using UdonSharp;
using UnityEngine;
using UnityEngine.UI;
using VRC.SDK3.UdonNetworkCalling;
using VRC.SDKBase;
using VRC.Udon.Common;
using VRC.Udon.Common.Interfaces;

namespace Ptahdalia.AITrail
{
    // Independent from the pen. Only this object's owner grants or ends a turn.
    // SetOwner on several objects is not atomic. Keep the write gate closed until
    // all four writer objects AND the current grant agree on the same player.
    [UdonBehaviourSyncMode(BehaviourSyncMode.Manual)]
    public class ManusTurn : UdonSharpBehaviour
    {
        public TrailPlayer player;
        public Text holderLabel;
        public Text takeLabel;

        [UdonSynced] private int holder = -1;
        [UdonSynced] private int revision;
        [UdonSynced] private double lastUse;
        public int Revision { get { return revision; } }

        private const double IdleSeconds = 120;
        private const int Take = 1;
        private const int Release = 2;
        private const int Extend = 3;
        private float nextPress;
        private float nextCheck;
        private float nextAttempt;
        private float nextRenewal;
        private float transferLimit;
        private float stableAt;
        private float returningUntil;
        private int observed = -1;
        private bool ready;
        private int retries;
        private bool retryScheduled;

        private double Age()
        {
            return Networking.CalculateServerDeltaTime(Networking.GetServerTimeInSeconds(), lastUse);
        }

        private bool Mine()
        {
            var me = Networking.LocalPlayer;
            return Utilities.IsValid(me) && me.playerId == holder && Networking.IsNetworkSettled
                && Age() < IdleSeconds;
        }

        public bool _CanAct()
        {
            return ready && observed == revision && Mine() && Time.realtimeSinceStartup >= returningUntil
                && OwnAll();
        }

        private bool OwnAll()
        {
            return Networking.IsOwner(player.gameObject) && Networking.IsOwner(player.penManager.gameObject)
                && Networking.IsOwner(player.pen.gameObject) && Networking.IsOwner(player.spatialAnchor.pickup.gameObject);
        }

        // Requests can arrive before the previous owner has received the grant.
        // A short retry is safer than allowing an arbitrary pickup to change hands.
        public bool _CanTransferTo(VRCPlayerApi target)
        {
            return Utilities.IsValid(target) && target.playerId == holder && Age() < IdleSeconds;
        }

        public void _Take()
        {
            if (Time.realtimeSinceStartup < nextPress || !Networking.IsNetworkSettled) return;
            nextPress = Time.realtimeSinceStartup + 1f;
            if (Mine())
            {
                _Touch();
                return;
            }
            if (holder >= 0) { player.status.text = "Please wait for the current artist."; return; }
            if (revision != 0 && VRCPlayerApi.GetPlayerCount() > 1 && Age() < 2.5)
            {
                player.status.text = "The pen is returning. Try again in a moment.";
                return;
            }
            player.status.text = "Requesting the pen...";
            Send(Take);
        }

        public void _Return()
        {
            if (!Mine() || Time.realtimeSinceStartup < returningUntil) return;
            if (player.Playing || player.spatialAnchor.pickup.IsHeld)
            {
                player.status.text = "Stop the drawing and drop the origin first.";
                return;
            }
            returningUntil = Time.realtimeSinceStartup + 4f;
            player.spatialAnchor._RefreshMode();
            Send(Release);
        }

        public void _Touch()
        {
            if (!Mine() || Time.realtimeSinceStartup < nextRenewal) return;
            nextRenewal = Time.realtimeSinceStartup + 15f;
            if (Age() >= 10) Send(Extend);
        }

        private void Send(int action)
        {
            if (Networking.IsOwner(gameObject)) Decide(Networking.LocalPlayer, action, revision);
            else SendCustomNetworkEvent(NetworkEventTarget.Owner, nameof(RequestPenTurn), action, revision);
        }

        [NetworkCallable(maxEventsPerSecond: 2)]
        public void RequestPenTurn(int action, int expected)
        {
            if (NetworkCalling.InNetworkCall) Decide(NetworkCalling.CallingPlayer, action, expected);
        }

        private void Decide(VRCPlayerApi sender, int action, int expected)
        {
            if (!Networking.IsOwner(gameObject) || !Networking.IsNetworkSettled ||
                !Utilities.IsValid(sender) || expected != revision) return;
            if (action == Take)
            {
                if (holder >= 0 || (revision != 0 && VRCPlayerApi.GetPlayerCount() > 1 && Age() < 2.5)) return;
                holder = sender.playerId;
                revision++;
                Publish();
                return;
            }
            if (sender.playerId != holder || Age() >= IdleSeconds) return;
            if (action == Release) EndTurn();
            else if (action == Extend && Age() >= 8) Publish();
        }

        private void EndTurn()
        {
            if (holder < 0 || !Networking.IsOwner(gameObject)) return;
            holder = -1;
            revision++;
            Publish();
        }

        private void Publish()
        {
            lastUse = Networking.GetServerTimeInSeconds();
            retries = 0;
            RequestSerialization();
            Apply();
        }

        public override bool OnOwnershipRequest(VRCPlayerApi requester, VRCPlayerApi newOwner)
        {
            // Voluntary hand-offs concern the pen only. VRChat reassigns the
            // ledger on a disconnect, independently of this callback.
            return false;
        }

        public override void OnPlayerLeft(VRCPlayerApi departed)
        {
            if (Networking.IsOwner(gameObject) && departed.playerId == holder) EndTurn();
        }

        public override void OnOwnershipTransferred(VRCPlayerApi next)
        {
            if (Utilities.IsValid(next) && next.isLocal) RequestSerialization();
            nextCheck = 0f;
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

        public override void OnDeserialization() { Apply(); }

        private void Update()
        {
            float now = Time.realtimeSinceStartup;
            if (now < nextCheck || !Networking.IsNetworkSettled) return;
            nextCheck = now + .5f;
            if (holder >= 0 && Networking.IsOwner(gameObject) &&
                (Age() >= IdleSeconds || !Utilities.IsValid(VRCPlayerApi.GetPlayerById(holder))))
            {
                EndTurn();
                return;
            }
            Apply();
            if (player.Playing && _CanAct()) _Touch();
        }

        private void Apply()
        {
            float now = Time.realtimeSinceStartup;
            bool changed = observed != revision;
            if (changed)
            {
                observed = revision;
                ready = false;
                nextAttempt = nextRenewal = returningUntil = stableAt = 0f;
                transferLimit = now + 15f;
                player.spatialAnchor._RefreshMode();
                player.gallery._Refresh();
                if (holder < 0) player.status.text = "Take the pen to draw. Clear before replaying.";
            }
            if (Mine() && !ready && now >= returningUntil)
            {
                if (now > transferLimit)
                {
                    // An incomplete transfer cannot reserve the panel forever.
                    player.status.text = "Transfer timed out. Take the pen again.";
                    returningUntil = now + 4f;
                    Send(Release);
                    return;
                }
                if (!OwnAll() && now >= nextAttempt)
                {
                    nextAttempt = now + 1.5f;
                    stableAt = now + 1f;
                    Claim(player.gameObject);
                    Claim(player.pen.gameObject);
                    Claim(player.penManager.gameObject);
                    Claim(player.spatialAnchor.pickup.gameObject);
                }
                if (OwnAll() && now >= stableAt)
                {
                    ready = true;
                    player.status.text = "Your turn. Choose a picture or paste commands.";
                    player.spatialAnchor._RefreshMode();
                }
            }
            if (ready && !_CanAct())
            {
                ready = false;
                transferLimit = now + 15f;
                player.spatialAnchor._RefreshMode();
            }
            takeLabel.text = Mine() ? "Keep pen" : "Take pen";
            if (holder < 0)
            {
                holderLabel.text = revision != 0 && VRCPlayerApi.GetPlayerCount() > 1 && Age() < 2.5
                    ? "Returning the pen..." : "Pen available";
                return;
            }
            var artist = VRCPlayerApi.GetPlayerById(holder);
            string name = Utilities.IsValid(artist) ? artist.displayName : "Connecting...";
            if (name.Length > 20) name = name.Substring(0, 19) + "...";
            holderLabel.text = Mine() && !ready ? "Receiving the pen..." :
                "Artist   " + name + "   /   " + Mathf.Max(0, (int)(IdleSeconds - Age())) + "s";
        }

        private void Claim(GameObject target)
        {
            if (!Networking.IsOwner(target)) Networking.SetOwner(Networking.LocalPlayer, target);
        }
    }
}
