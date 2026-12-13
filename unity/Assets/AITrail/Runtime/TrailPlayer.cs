using QvPen.UdonScript;
using UdonSharp;
using UnityEngine;
using UnityEngine.UI;
using VRC.SDKBase;
using VRC.Udon.Common.Interfaces;

namespace Ptahdalia.AITrail
{
    // The station's mode, anchor and gallery share this object and are Manual.
    // With Worlds 3.10.6, mixing NoVariableSync here can flip the whole object's
    // SyncMethod on scene load. The player itself has no synchronized fields.
    [UdonBehaviourSyncMode(BehaviourSyncMode.Manual)]
    public class TrailPlayer : UdonSharpBehaviour
    {
        public TrailInput parser;
        public Transform plane;
        public TrailSpatialAnchor spatialAnchor;
        public LineRenderer staging;
        public QvPen_PenManager penManager;
        public QvPen_Pen pen;
        public InputField input;
        public Text status;
        public TextAsset fixedSample;
        public TextAsset aiSample;
        // Unassigned on the original, single-owner Trail Lab and 3D scenes.
        public ManusGallery gallery;

        public bool Playing { get; private set; }
        public int CompletedStrokes { get; private set; }

        private QvPen_Manager inkRegistry;
        private QvPen_LateSync lateSync;
        private int penId;
        private int pendingId;
        private int lastLocalId;
        private bool watchLastInk;
        private Vector3[] pendingPacket;
        private float nextTick;
        private float strokeDeadline;
        private float runDeadline;
        private float clearUntil;
        private float nextInput;
        private int runTurn;
        private int clearFrame = -1;
        private Vector3 runOrigin;
        private Quaternion runRotation;

        private void Show(string message)
        {
            if (Utilities.IsValid(status)) status.text = message;
        }

        private bool CanWrite()
        {
            return Utilities.IsValid(Networking.LocalPlayer) && Utilities.IsValid(pen) &&
                Utilities.IsValid(penManager) && Networking.IsOwner(gameObject) &&
                Networking.IsOwner(pen.gameObject) && Networking.IsOwner(penManager.gameObject) &&
                !pen.isHeld && (!Utilities.IsValid(gallery) || gallery.turn._CanAct());
        }

        // QvPen reparents each pen's LateSync pool beneath its shared root during Start.
        private bool FindInkPool()
        {
            if (Utilities.IsValid(lateSync)) return true;
            var root = GameObject.Find("/" + QvPen_Pen.inkPoolRootName);
            if (!Utilities.IsValid(root)) return false;
            inkRegistry = root.GetComponent<QvPen_Manager>();
            if (!Utilities.IsValid(inkRegistry)) return false;
            var pools = root.GetComponentsInChildren<QvPen_LateSync>();
            for (int i = 0; i < pools.Length; i++)
            {
                if (pools[i].pen != pen) continue;
                penId = QvPenUtilities.Vector3ToInt32(pen.penIdVector);
                lateSync = pools[i];
                return true;
            }
            return false;
        }

        public void _RunFixed()
        {
            if (Utilities.IsValid(fixedSample)) Begin(fixedSample.text);
        }

        public void _RunInput()
        {
            if (Utilities.IsValid(input)) Begin(input.text);
        }

        public void _PlayDrawing(string source) { Begin(source); }

        public bool _CanSwitchMode()
        {
            if (!CanWrite()) { Show("Take the pen before switching modes."); return false; }
            if (Playing) { Show("Stop playback and clear before switching modes."); return false; }
            if (!Networking.IsNetworkSettled || !FindInkPool())
            {
                Show("QvPen is starting. Select the mode again shortly.");
                return false;
            }
            if ((Utilities.IsValid(gallery) && gallery.Occupied) ||
                lateSync.InkPoolSynced.childCount != 0 || lateSync.InkPoolNotSynced.childCount != 0 ||
                (Utilities.IsValid(spatialAnchor) && spatialAnchor.Locked))
            {
                Show("Clear this station's drawing before switching modes.");
                return false;
            }
            if (Utilities.IsValid(spatialAnchor) && parser.spatial &&
                (spatialAnchor.pickup.IsHeld || !Networking.IsOwner(spatialAnchor.pickup.gameObject)))
            {
                Show("Drop the origin and let it return to the pen owner before switching modes.");
                return false;
            }
            return true;
        }

        public void _LoadAI()
        {
            if (!Utilities.IsValid(input) || !Utilities.IsValid(aiSample)) return;
            input.text = aiSample.text;
            Show("Sample loaded. Select Run text.");
        }

        private void Begin(string source)
        {
            if (Playing) { Show("Playback active. Stop before changing input."); return; }
            if (!Utilities.IsValid(parser) || !Utilities.IsValid(staging) ||
                (parser.spatial ? !Utilities.IsValid(spatialAnchor) : !Utilities.IsValid(plane)))
            {
                Show("Drawing panel is missing a scene reference.");
                return;
            }
            if (!CanWrite()) { Show("Take the pen before drawing."); return; }
            // Reject panel presses while positioning, before parsing or throttling the next real press.
            if (parser.spatial && spatialAnchor.PanelStartOnly && Utilities.IsValid(spatialAnchor.pickup) &&
                spatialAnchor.pickup.IsHeld)
            {
                Show("Drop the origin, then start from this panel.");
                return;
            }
            if (Utilities.IsValid(gallery) && gallery.Occupied)
            {
                Show("Clear the previous drawing before running again.");
                return;
            }
            if (Time.frameCount == clearFrame || Time.realtimeSinceStartup < clearUntil)
            {
                Show("Clear in progress. Select Run again shortly.");
                return;
            }
            if (!Networking.IsNetworkSettled || !FindInkPool())
            {
                Show("QvPen is starting. Select Run again shortly.");
                return;
            }
            if (lateSync.InkPoolSynced.childCount > 0 || lateSync.InkPoolNotSynced.childCount > 0)
            {
                Show("Clear the previous drawing before running again.");
                return;
            }
            if (Utilities.IsValid(gallery))
            {
                if (Time.realtimeSinceStartup < nextInput) return;
                nextInput = Time.realtimeSinceStartup + .45f;
            }
            if (!parser._Parse(source)) { Show("Input rejected: " + parser.error); return; }
            if (parser.spatial)
            {
                if (spatialAnchor.Locked) { Show("Clear to unlock the origin before running again."); return; }
                if (!spatialAnchor._TryLock())
                {
                    Show("Waiting for the origin. Have its holder drop it, then select Run.");
                    return;
                }
                runOrigin = spatialAnchor.PosePosition;
                runRotation = spatialAnchor.PoseRotation;
            }

            pen._SetEnabledLateSync(true);
            CompletedStrokes = 0;
            watchLastInk = false;
            pendingPacket = null;
            nextTick = Time.realtimeSinceStartup;
            strokeDeadline = nextTick + 12f;
            bool largeRun = parser.lettering || parser.spatial;
            runDeadline = nextTick + (largeRun ? (parser.extendedStrokeLimit ? 360f : 240f) : 60f);
            Playing = true;
            if (Utilities.IsValid(gallery))
            {
                runTurn = gallery.turn.Revision;
                gallery.turn._Touch();
                gallery._Began();
            }
            Show("Drawing " + parser.strokeCount + " strokes.");
            if (parser.spatial) Debug.Log("[TrailSpatial] start origin=" + runOrigin +
                " rotation=" + runRotation + " strokes=" + parser.strokeCount);
        }

        private bool PackNext()
        {
            pendingId = penManager.InkId;
            if (inkRegistry.HasInk(penId, pendingId)) return false;
            int start = parser.strokeStart[CompletedStrokes];
            int length = parser.strokeLength[CompletedStrokes];
            float coordinateMax = parser.CoordinateMax;
            staging.positionCount = length;
            for (int i = 0; i < length; i++)
            {
                int index = start + i;
                Vector3 worldPoint;
                if (parser.spatial)
                {
                    var millimetres = new Vector3(parser.pointX[index], parser.pointY[index], parser.pointZ[index]);
                    worldPoint = runOrigin + runRotation * (millimetres * 0.001f);
                }
                else
                {
                    var point = new Vector3(parser.pointX[index] / coordinateMax, parser.pointY[index] / coordinateMax, 0f);
                    worldPoint = plane.TransformPoint(point);
                }
                staging.SetPosition(i, worldPoint);
            }
            pendingPacket = pen._PackData(staging, QvPen_Pen_Mode.Draw,
                QvPenUtilities.Int32ToVector3(pendingId),
                QvPenUtilities.GetPlayerIdVector(Networking.LocalPlayer.playerId));
            staging.positionCount = 0;
            return pendingPacket != null;
        }

        private void Update()
        {
            if (!Playing && !watchLastInk) return;
            float now = Time.realtimeSinceStartup;
            if (now < nextTick) return;
            if (Utilities.IsValid(gallery) && (runTurn != gallery.turn.Revision || !CanWrite()))
            {
                watchLastInk = false;
                if (Playing) Halt("Playback stopped: turn changed.");
                return;
            }
            if (watchLastInk && !inkRegistry.HasInk(penId, lastLocalId))
            {
                watchLastInk = false;
                Halt("QvPen lost the previous ink. Clear and retry.");
                return;
            }
            if (!Playing)
            {
                nextTick = now + 1f;
                return;
            }
            if (!CanWrite()) { Halt("Playback stopped: pen ownership changed."); return; }
            if (now > runDeadline || now > strokeDeadline)
            {
                Halt("QvPen send timed out. Clear and retry.");
                return;
            }
            nextTick = now + 0.25f;
            if (!Networking.IsNetworkSettled || Networking.IsClogged) return;
            if (pendingPacket == null && !PackNext()) { Halt("Could not prepare QvPen ink."); return; }
            if (penManager.InkId != pendingId) { Halt("Dedicated pen changed during playback."); return; }

            // QvPen silently drops calls while its single-packet sync buffer is busy.
            // An accepted packet synchronously creates its ID in QvPen's local registry.
            // Retry the same ID on backpressure. It is safe to advance only once.
            pen._SendData(pendingPacket);
            if (!inkRegistry.HasInk(penId, pendingId)) return;
            penManager._IncrementInkId();
            watchLastInk = true;
            lastLocalId = pendingId;
            pendingPacket = null;
            CompletedStrokes++;
            bool fasterPlayback = (parser.lettering || parser.spatial) && parser.extendedStrokeLimit;
            nextTick = now + (fasterPlayback ? 0.18f : 0.4f);
            strokeDeadline = now + 12f;
            if (CompletedStrokes == parser.strokeCount)
            {
                Playing = false;
                if (Utilities.IsValid(gallery)) gallery._Ended(true);
                Show("Drawn locally: " + CompletedStrokes + " strokes. Clear before rerunning.");
                if (parser.spatial) Debug.Log("[TrailSpatial] complete origin=" + runOrigin +
                    " rotation=" + runRotation + " strokes=" + CompletedStrokes);
            }
            else
                Show("Drawn " + CompletedStrokes + " / " + parser.strokeCount);
        }

        private void Halt(string message)
        {
            Playing = false;
            if (Utilities.IsValid(gallery)) gallery._Ended(false);
            pendingPacket = null;
            Show(message);
        }

        public void _Stop()
        {
            if (Playing && CanWrite()) Halt("Stopped after " + CompletedStrokes + " strokes.");
        }

        public void _Clear()
        {
            if (!CanWrite()) { Show("Take the pen before clearing."); return; }
            if (Utilities.IsValid(gallery))
            {
                if (Playing) { Show("Stop the drawing before clearing."); return; }
                if (Time.frameCount == clearFrame || Time.realtimeSinceStartup < clearUntil) return;
            }
            if (!Networking.IsNetworkSettled || !FindInkPool())
            {
                Show("QvPen is starting. Select Clear again shortly.");
                return;
            }
            if (Utilities.IsValid(gallery))
            {
                if (!gallery.Occupied && lateSync.InkPoolSynced.childCount == 0 &&
                    lateSync.InkPoolNotSynced.childCount == 0 && !spatialAnchor.Locked) return;
                gallery.turn._Touch();
                gallery._Cleared();
            }
            watchLastInk = false;
            Playing = false;
            pendingPacket = null;
            Show("Dedicated pen cleared.");
            CompletedStrokes = 0;
            nextInput = 0f;
            clearFrame = Time.frameCount;
            bool multiplayer = VRCPlayerApi.GetPlayerCount() > 1;
            clearUntil = Time.realtimeSinceStartup + (multiplayer ? 1f : 0f);
            if (multiplayer)
                penManager.SendCustomNetworkEvent(NetworkEventTarget.All, nameof(QvPen_PenManager.Clear));
            else
                penManager.Clear();
            if (Utilities.IsValid(spatialAnchor)) spatialAnchor._Release();
        }
    }
}
