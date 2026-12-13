using UdonSharp;
using UnityEngine;
using UnityEngine.UI;
using VRC.SDK3.Data;
using VRC.SDK3.StringLoading;
using VRC.SDKBase;

namespace Ptahdalia.AITrail
{
    // The URL is fixed at authoring time. Only a six-digit lookup key is entered
    // in-world. Download, validation and preview are local and never call Run.
    [UdonBehaviourSyncMode(BehaviourSyncMode.NoVariableSync)]
    public class ManusCatalog : UdonSharpBehaviour
    {
        public VRCUrl catalogUrl = new VRCUrl("https://riluchi.github.io/MANUS-VI/codes.txt");
        [Tooltip("Seconds to reuse validated catalog data. Set 0 to fetch it for every lookup.")]
        [Range(0, 300)] public int cacheSeconds = 30;
        public TrailPlayer player;
        public ManusTurn turn;
        public InputField code;
        public TrailInput validator;

        private string cache;
        private float cacheUntil;
        private float nextRequest;
        private float nextLookup;
        private bool downloading;
        private int startedTurn;
        private string requested;
        private string draft;
        private bool spatial;
        private string document;
        private int cursor;
        private DataDictionary seen;
        private string match;
        private bool matchSpatial;
        private int strokes;
        private int points;

        private bool SixDigits(string value)
        {
            if (value == null || value.Length != 6) return false;
            for (int i = 0; i < 6; i++)
                if (value[i] < '0' || value[i] > '9') return false;
            return true;
        }

        private bool Unchanged()
        {
            return turn.Revision == startedTurn && turn._CanAct() && !player.Playing &&
                player.parser.spatial == spatial && player.input.text == draft && code.text == requested;
        }

        public void _Load()
        {
            float now = Time.realtimeSinceStartup;
            if (downloading || document != null || player.Playing || now < nextLookup) return;
            if (!turn._CanAct()) { player.status.text = "Take the pen before loading a code."; return; }
            if (!SixDigits(code.text)) { player.status.text = "Enter exactly six digits."; return; }
            requested = code.text;
            startedTurn = turn.Revision;
            spatial = player.parser.spatial;
            draft = player.input.text;
            nextLookup = now + 1f;
            if (cacheSeconds > 0 && cache != null && now < cacheUntil)
            {
                BeginCheck(cache);
                return;
            }
            if (now < nextRequest) { player.status.text = "Please wait before trying the catalog again."; return; }
            if (catalogUrl == null || string.IsNullOrEmpty(catalogUrl.Get()))
            {
                player.status.text = "Catalog unavailable. Paste commands instead.";
                return;
            }
            downloading = true;
            nextRequest = now + 10f;
            player.status.text = "Loading the catalog. Paste remains available.";
            VRCStringDownloader.LoadUrl(catalogUrl, this);
        }

        public override void OnStringLoadError(IVRCStringDownload result)
        {
            if (!downloading) return;
            downloading = false;
            if (Unchanged()) player.status.text = "Catalog unavailable. Paste commands or try again.";
        }

        public override void OnStringLoadSuccess(IVRCStringDownload result)
        {
            if (!downloading) return;
            downloading = false;
            if (!Unchanged() || result.Url.Get() != catalogUrl.Get()) return;
            BeginCheck(result.Result);
        }

        private void BeginCheck(string text)
        {
            if (string.IsNullOrEmpty(text) || text.Length > 131072 || text.IndexOf('\r') != -1)
            {
                Reject();
                return;
            }
            player.status.text = "Checking the catalog...";
            document = text;
            cursor = 0;
            seen = new DataDictionary();
            match = null;
            SendCustomEventDelayedFrames(nameof(_CheckEntry), 1);
        }

        // One bounded entry per frame. A separate parser protects in-flight ink
        // if Run text is selected before the download has completed.
        public void _CheckEntry()
        {
            if (document == null) return;
            if (!Unchanged()) { Discard(); return; }
            int start = cursor + 11;
            if (start >= document.Length || document[cursor] != '@' || document[cursor + 7] != ' ' ||
                (document[cursor + 8] != '2' && document[cursor + 8] != '3') ||
                document[cursor + 9] != 'D' || document[cursor + 10] != '\n')
            {
                Reject();
                return;
            }
            string id = document.Substring(cursor + 1, 6);
            if (!SixDigits(id) || seen.ContainsKey(id)) { Reject(); return; }
            seen.Add(id, true);
            bool volume = document[cursor + 8] == '3';
            int end = document.IndexOf('@', start);
            if (end < 0) end = document.Length;
            if (end - start < 2 || end - start > 16000 || document[end - 2] != 'U' || document[end - 1] != '\n')
            {
                Reject();
                return;
            }
            string commands = document.Substring(start, end - start);
            validator.lettering = true;
            validator.spatial = volume;
            validator.extendedStrokeLimit = !volume;
            if (!validator._Parse(commands) || commands.Length + validator.pointCount + validator.strokeCount > 16000)
            {
                Reject();
                return;
            }
            if (id == requested)
            {
                match = commands;
                matchSpatial = volume;
                strokes = validator.strokeCount;
                points = validator.pointCount;
            }
            cursor = end;
            if (cursor < document.Length)
            {
                SendCustomEventDelayedFrames(nameof(_CheckEntry), 1);
                return;
            }
            if (cacheSeconds <= 0) cache = null;
            else if (document != cache || Time.realtimeSinceStartup >= cacheUntil)
            {
                cache = document;
                cacheUntil = Time.realtimeSinceStartup + Mathf.Min(cacheSeconds, 300);
            }
            if (match == null) player.status.text = "Code not found in the catalog.";
            else if (matchSpatial != spatial) player.status.text = matchSpatial ?
                "Select 3D origin and load this code again." : "Select 2D board and load this code again.";
            else
            {
                player.input.text = match;
                player.status.text = requested + "   /   " + strokes + " strokes, " + points + " points. Select Run text.";
            }
            Discard();
        }

        private void Reject()
        {
            player.status.text = "Invalid catalog. Your draft is unchanged.";
            Discard();
        }

        private void Discard()
        {
            document = null;
            seen = null;
            match = null;
            draft = null;
        }
    }
}
