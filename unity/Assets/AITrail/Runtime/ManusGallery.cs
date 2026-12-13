using QvPen.UdonScript;
using UdonSharp;
using UnityEngine;
using UnityEngine.UI;
using VRC.SDKBase;
using VRC.Udon.Common;

namespace Ptahdalia.AITrail
{
    // Shares the playback object's ownership. A quiz answer stays local until
    // the final native stroke is accepted. No pasted commands are synchronized.
    [UdonBehaviourSyncMode(BehaviourSyncMode.Manual)]
    public class ManusGallery : UdonSharpBehaviour
    {
        public TrailPlayer player;
        public TrailStationMode mode;
        public ManusTurn turn;
        public QvPen_LateSync pool;
        public TextAsset[] drawings;
        public string[] titles;
        public Text exhibitLabel;
        public Text visibilityLabel;
        public Text sampleLabel;

        // Zero is empty. Negative values describe a drawing in progress or on
        // display. Only a completed quiz publishes a positive answer index.
        private const int Drawing = -1;
        private const int Guessing = -2;
        private const int Displayed = -3;
        private const int Paused = -4;
        [UdonSynced] private int exhibit;
        [UdonSynced] private int artistTurn;
        public bool Occupied { get { return exhibit != 0; } }

        private int quizAnswer;
        private int previousQuiz = -1;
        private bool hidden;
        private int hiddenSynced;
        private int hiddenLocal;
        private int retries;
        private bool retryScheduled;

        private void Start() { _Refresh(); }

        public void _Owl() { Play(1, false); }
        public void _Demon() { Play(2, false); }
        public void _Winter() { Play(3, false); }
        public void _King() { Play(4, false); }
        public void _Orbit() { Play(6, false); }
        public void _Quiz()
        {
            int first = mode.Spatial ? 4 : 0;
            int end = mode.Spatial ? 7 : 4;
            int id = Random.Range(first, end);
            if (id == previousQuiz) id = first + (id - first + 1) % (end - first);
            Play(id, true);
        }

        private void Play(int id, bool quiz)
        {
            if (player.Playing || !player._CanSwitchMode()) return;
            if (id >= 4) mode._Mode3D();
            else mode._Mode2D();
            if (mode.Spatial != (id >= 4)) return;
            quizAnswer = quiz ? id + 1 : 0;
            player._PlayDrawing(drawings[id].text);
            if (quiz && player.Playing) previousQuiz = id;
            if (!player.Playing) quizAnswer = 0;
        }

        public void _Began()
        {
            artistTurn = turn.Revision;
            Publish(quizAnswer == 0 ? Drawing : Guessing);
        }

        public void _Ended(bool complete)
        {
            if (Networking.IsOwner(gameObject) && artistTurn == turn.Revision)
                Publish(complete ? (quizAnswer == 0 ? Displayed : quizAnswer) : Paused);
            quizAnswer = 0;
        }

        public void _Cleared()
        {
            quizAnswer = 0;
            hiddenSynced = hiddenLocal = 0;
            Publish(0);
        }

        private void Publish(int state)
        {
            if (!Networking.IsOwner(gameObject)) return;
            exhibit = state;
            retries = 0;
            RequestSerialization();
            _Refresh();
        }

        public override void OnPostSerialization(SerializationResult result)
        {
            if (result.success || retries >= 3 || retryScheduled || !Networking.IsOwner(gameObject)) return;
            retries++;
            retryScheduled = true;
            SendCustomEventDelayedSeconds(nameof(_Retry), 1f);
        }

        public void _Retry()
        {
            retryScheduled = false;
            if (Networking.IsOwner(gameObject)) RequestSerialization();
        }

        public override void OnDeserialization() { _Refresh(); }

        public void _Refresh()
        {
            sampleLabel.text = mode.Spatial ? "Cube" : "Sail";
            visibilityLabel.text = hidden ? "Show for me" : "Hide for me";
            if (hidden) exhibitLabel.text = "Ink hidden on this device";
            else if (exhibit == 0) exhibitLabel.text = "GALLERY     /     choose a drawing";
            else if (exhibit > 0 && exhibit <= titles.Length) exhibitLabel.text = "Answer    /    " + titles[exhibit - 1];
            else if (exhibit == Drawing && artistTurn == turn.Revision) exhibitLabel.text = "Drawing in progress";
            else if (exhibit == Guessing && artistTurn == turn.Revision) exhibitLabel.text = "QUIZ     /     What is it?";
            else exhibitLabel.text = exhibit == Displayed ? "On display" : "Stopped    /    Clear to start again";
        }

        public void _Visibility()
        {
            hidden = !hidden;
            hiddenSynced = SetVisible(pool.InkPoolSynced, 0, !hidden);
            hiddenLocal = SetVisible(pool.InkPoolNotSynced, 0, !hidden);
            _Refresh();
        }

        // Leave GameObjects active. QvPen still needs to enumerate these lines
        // for late joiners even if this particular viewer has hidden the ink.
        private void LateUpdate()
        {
            if (!hidden) return;
            if (pool.InkPoolSynced.childCount != hiddenSynced)
                hiddenSynced = SetVisible(pool.InkPoolSynced, hiddenSynced, false);
            if (pool.InkPoolNotSynced.childCount != hiddenLocal)
                hiddenLocal = SetVisible(pool.InkPoolNotSynced, hiddenLocal, false);
        }

        private int SetVisible(Transform root, int first, bool visible)
        {
            int count = root.childCount;
            for (int i = first > count ? 0 : first; i < count; i++)
            {
                var line = root.GetChild(i).GetComponent<LineRenderer>();
                if (Utilities.IsValid(line)) line.enabled = visible;
            }
            return count;
        }
    }
}
