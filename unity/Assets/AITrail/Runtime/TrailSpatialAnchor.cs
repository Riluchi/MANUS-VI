using UdonSharp;
using UnityEngine;
using VRC.SDK3.Components;
using VRC.SDK3.UdonNetworkCalling;
using VRC.SDKBase;
using VRC.Udon.Common;
using VRC.Udon.Common.Interfaces;

namespace Ptahdalia.AITrail
{
    // Lives with the fixed playback authority. The movable pickup has its own
    // ownership and uses VRCObjectSync only for its freely placed pose.
    [UdonBehaviourSyncMode(BehaviourSyncMode.Manual)]
    public class TrailSpatialAnchor : UdonSharpBehaviour
    {
        public VRCPickup pickup;
        // The optional parser follows a dual-mode station. Legacy 3D scenes always enable their origin.
        public TrailInput modeParser;
        public ManusTurn turn;
        // Only the standalone King demo supports drawing with the pickup.
        // Existing dual-mode prefabs already carry the parser, even before MANUS-VI.
        public bool PanelStartOnly { get { return Utilities.IsValid(modeParser) || Utilities.IsValid(turn); } }
        public bool CanMove { get { return !Utilities.IsValid(turn) || turn._CanAct(); } }
        [UdonSynced] private bool locked;
        [UdonSynced] private Vector3 posePosition;
        [UdonSynced] private Quaternion poseRotation = Quaternion.identity;

        public bool Locked { get { return locked; } }
        public Vector3 PosePosition { get { return posePosition; } }
        public Quaternion PoseRotation { get { return poseRotation; } }
        public bool OriginEnabled { get { return !Utilities.IsValid(modeParser) || modeParser.spatial; } }

        private bool ready;
        private int retries;
        private bool retryScheduled;
        private bool awaitingTransfer;
        private bool transferConfirmed;
        private int offeringPlayerId;
        private int offeredRelease;
        private bool fixedOnReturn;
        private bool queuedFixed;
        private float transferDeadline;
        private Vector3 releasedPosition;
        private Quaternion releasedRotation;

        private void Start()
        {
            if (Utilities.IsValid(pickup)) pickup.pickupable = false;
        }

        public bool _TryLock()
        {
            if (!CanMove || !OriginEnabled || locked || !Utilities.IsValid(pickup) || !Networking.IsNetworkSettled ||
                !Networking.IsOwner(gameObject) || !Networking.IsOwner(pickup.gameObject))
                return false;
            var holder = pickup.currentPlayer;
            if (pickup.IsHeld && (PanelStartOnly || !Utilities.IsValid(holder) || !holder.isLocal)) return false;

            _FinishTransfer();
            if (awaitingTransfer) return false;
            queuedFixed = false;
            // Sample before Drop can change the hand attachment or object pose.
            posePosition = pickup.transform.position;
            poseRotation = pickup.transform.rotation;
            locked = true;
            Apply();
            Publish();
            return true;
        }

        public void _Release()
        {
            if (!Networking.IsOwner(gameObject)) return;
            awaitingTransfer = false;
            queuedFixed = false;
            if (!locked) return;
            locked = false;
            Apply();
            Publish();
        }

        private void Publish()
        {
            retries = 0;
            RequestSerialization();
        }

        public override void OnPostSerialization(SerializationResult result)
        {
            if (result.success || !Networking.IsOwner(gameObject) || retries >= 3 || retryScheduled) return;
            retries++;
            retryScheduled = true;
            SendCustomEventDelayedSeconds(nameof(_RetryPose), 1f);
        }

        public void _RetryPose()
        {
            retryScheduled = false;
            if (Networking.IsOwner(gameObject)) RequestSerialization();
        }

        // The person who released the marker offers its final pose. They retain
        // ownership until this client has the pose, so an interpolated remote
        // transform is never used as the position of that hand-off.
        [NetworkCallable(maxEventsPerSecond: 4)]
        public void _OfferPlacement(int release, Vector3 position, Quaternion rotation, bool drawFixed)
        {
            if (Utilities.IsValid(turn)) return; // Public station origins belong to the active artist.
            if (!NetworkCalling.InNetworkCall || !Networking.IsOwner(gameObject) || !OriginEnabled || locked || !Utilities.IsValid(pickup)) return;
            var sender = NetworkCalling.CallingPlayer;
            if (!Utilities.IsValid(sender) || sender.isLocal || !Networking.IsOwner(sender, pickup.gameObject)) return;
            float rotationSize = Quaternion.Dot(rotation, rotation);
            if (float.IsNaN(position.sqrMagnitude) || float.IsInfinity(position.sqrMagnitude) ||
                !(rotationSize > 0.99f && rotationSize < 1.01f)) return;
            var grip = pickup.GetComponent<TrailAnchorGrip>();
            if (!Utilities.IsValid(grip)) return;
            if (awaitingTransfer && offeringPlayerId == sender.playerId && offeredRelease == release)
            {
                if (!transferConfirmed)
                    grip.SendCustomNetworkEvent(NetworkEventTarget.Owner, nameof(TrailAnchorGrip._ReturnPlacement), release);
                return;
            }
            releasedPosition = position;
            releasedRotation = rotation;
            awaitingTransfer = true;
            transferConfirmed = false;
            offeringPlayerId = sender.playerId;
            offeredRelease = release;
            // Old senders can still request a sample. A station only accepts the pose.
            fixedOnReturn = drawFixed && !PanelStartOnly;
            transferDeadline = Time.realtimeSinceStartup + 8f;
            grip.SendCustomNetworkEvent(NetworkEventTarget.Owner, nameof(TrailAnchorGrip._ReturnPlacement), release);
        }

        [NetworkCallable(maxEventsPerSecond: 4)]
        public void _ConfirmPlacement(int release)
        {
            if (!NetworkCalling.InNetworkCall || !Networking.IsOwner(gameObject) || !awaitingTransfer ||
                locked || release != offeredRelease) return;
            var sender = NetworkCalling.CallingPlayer;
            if (!Utilities.IsValid(sender) || sender.playerId != offeringPlayerId) return;
            transferConfirmed = true;
            _FinishTransfer();
        }

        public void _MarkerOwnerChanged(VRCPlayerApi newOwner)
        {
            if (!awaitingTransfer || !Utilities.IsValid(newOwner)) return;
            if (newOwner.isLocal) _FinishTransfer();
            else if (newOwner.playerId != offeringPlayerId) awaitingTransfer = false;
        }

        public override void OnPlayerLeft(VRCPlayerApi player)
        {
            if (awaitingTransfer && player.playerId == offeringPlayerId) awaitingTransfer = false;
        }

        public override void OnPlayerJoined(VRCPlayerApi player)
        {
            if (!player.isLocal && Networking.IsOwner(gameObject)) RequestSerialization();
        }

        public void _FinishTransfer()
        {
            if (!awaitingTransfer || !Utilities.IsValid(pickup) || !Networking.IsOwner(gameObject) ||
                !Networking.IsOwner(pickup.gameObject)) return;
            if (locked || pickup.IsHeld || Time.realtimeSinceStartup > transferDeadline ||
                !Utilities.IsValid(VRCPlayerApi.GetPlayerById(offeringPlayerId)))
            {
                awaitingTransfer = false;
                return;
            }
            // Confirmation and the VRC ownership callback are independent network messages.
            if (!transferConfirmed) return;
            awaitingTransfer = false;
            pickup.transform.SetPositionAndRotation(releasedPosition, releasedRotation);
            var sync = pickup.GetComponent<VRCObjectSync>();
            if (Utilities.IsValid(sync)) sync.FlagDiscontinuity();
            if (fixedOnReturn)
            {
                queuedFixed = true;
                SendCustomEventDelayedFrames(nameof(_RunReturnedFixed), 1);
            }
        }

        public void _RunReturnedFixed()
        {
            if (!queuedFixed) return;
            queuedFixed = false;
            if (PanelStartOnly || !OriginEnabled || locked || !Networking.IsOwner(gameObject) || !Utilities.IsValid(pickup) ||
                pickup.IsHeld || !Networking.IsOwner(pickup.gameObject)) return;
            var player = GetComponent<TrailPlayer>();
            if (Utilities.IsValid(player))
            {
                pickup.transform.SetPositionAndRotation(releasedPosition, releasedRotation);
                player._RunFixed();
            }
        }

        public override void OnDeserialization()
        {
            Apply();
        }

        public void _RefreshMode()
        {
            if (!OriginEnabled || !CanMove)
            {
                queuedFixed = false;
                awaitingTransfer = false;
                if (Utilities.IsValid(pickup) && pickup.IsHeld && Utilities.IsValid(pickup.currentPlayer) && pickup.currentPlayer.isLocal)
                    pickup.Drop();
            }
            Apply();
        }

        private void Apply()
        {
            if (!Utilities.IsValid(pickup)) return;
            pickup.pickupable = OriginEnabled && !locked && Networking.IsNetworkSettled && CanMove;
            if (!locked) return;
            awaitingTransfer = false;
            var holder = pickup.currentPlayer;
            if (Utilities.IsValid(holder) && holder.isLocal) pickup.Drop();
            pickup.transform.SetPositionAndRotation(posePosition, poseRotation);
            if (Networking.IsOwner(pickup.gameObject))
            {
                var sync = pickup.GetComponent<VRCObjectSync>();
                if (Utilities.IsValid(sync))
                {
                    sync.SetGravity(false);
                    sync.SetKinematic(true);
                    sync.FlagDiscontinuity();
                }
            }
        }

        public override void PostLateUpdate()
        {
            if (!Utilities.IsValid(pickup)) return;
            if (!ready)
            {
                if (!Networking.IsNetworkSettled) return;
                ready = true;
                Apply();
            }
            // A last hand/object-sync update may arrive after the lock. The
            // immutable drawing pose also determines the physical marker pose.
            if (locked && (pickup.transform.position != posePosition || pickup.transform.rotation != poseRotation))
                pickup.transform.SetPositionAndRotation(posePosition, poseRotation);
        }
    }
}
