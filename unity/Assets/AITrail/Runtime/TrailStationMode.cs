using UdonSharp;
using UnityEngine;
using UnityEngine.UI;
using VRC.SDKBase;
using VRC.Udon.Common;

namespace Ptahdalia.AITrail
{
    [UdonBehaviourSyncMode(BehaviourSyncMode.Manual)]
    public class TrailStationMode : UdonSharpBehaviour
    {
        public TrailPlayer player;
        public TextAsset boardSample;
        public TextAsset volumeSample;
        public Text title;
        public Text help;
        public GameObject board;
        public GameObject stand;
        public GameObject markerVisual;
        public Collider markerCollider;

        [UdonSynced] private bool spatial;
        public bool Spatial { get { return spatial; } }
        private bool initialized;
        private bool showingSpatial;
        private string boardDraft;
        private string volumeDraft;
        private int retries;
        private bool retryScheduled;

        private void Start() { Apply(); }
        public override void OnDeserialization() { Apply(); }
        public void _Mode2D() { Change(false); }
        public void _Mode3D() { Change(true); }

        private void Change(bool next)
        {
            if (spatial == next || !player._CanSwitchMode()) return;
            if (Utilities.IsValid(player.gallery)) player.gallery.turn._Touch();
            spatial = next;
            Apply();
            retries = 0;
            RequestSerialization();
        }

        private void Apply()
        {
            if (initialized && showingSpatial == spatial) return;
            if (!initialized)
            {
                boardDraft = player.input.text;
                volumeDraft = Utilities.IsValid(player.gallery) ? "" : volumeSample.text;
                initialized = true;
            }
            else if (showingSpatial) volumeDraft = player.input.text;
            else boardDraft = player.input.text;
            showingSpatial = spatial;
            player.parser.lettering = true;
            player.parser.spatial = spatial;
            player.parser.extendedStrokeLimit = !spatial;
            player.fixedSample = spatial ? volumeSample : boardSample;
            player.aiSample = player.fixedSample;
            player.input.text = spatial ? volumeDraft : boardDraft;
            title.text = spatial ? "Trail Pen / 3D origin" : "Trail Pen / 2D board";
            help.text = spatial ? "XYZ in mm. Move and drop the cyan origin.\nSelect Run sample or Run text here."
                : "XY on the board: 0 to 999. Paste commands.\nClear the current drawing to switch modes.";
            player.status.text = spatial ? "3D ready. Pen owner operates the panel." : "2D ready. Pen owner operates the panel.";
            if (Utilities.IsValid(player.gallery))
            {
                title.text = spatial ? "MANUS-VI   /   3D" : "MANUS-VI   /   2D";
                help.text = spatial ? "Move and drop the origin, then draw. XYZ in mm." : "Paste XY commands or load a six-digit code.";
                player.status.text = "Clear the drawing before switching modes.";
                player.gallery._Refresh();
            }
            board.SetActive(!spatial);
            stand.SetActive(spatial);
            markerVisual.SetActive(spatial);
            markerCollider.enabled = spatial;
            player.spatialAnchor._RefreshMode();
        }

        public override void OnPlayerJoined(VRCPlayerApi joined)
        {
            if (!joined.isLocal && Networking.IsOwner(gameObject)) RequestSerialization();
        }

        public override void OnPostSerialization(SerializationResult result)
        {
            if (result.success || !Networking.IsOwner(gameObject) || retryScheduled || retries >= 3) return;
            retries++;
            retryScheduled = true;
            SendCustomEventDelayedSeconds(nameof(_RetryMode), 1f);
        }

        public void _RetryMode()
        {
            retryScheduled = false;
            if (Networking.IsOwner(gameObject)) RequestSerialization();
        }
    }
}
