using UdonSharp;
using UnityEngine;
using VRC.SDK3.UdonNetworkCalling;
using VRC.SDKBase;
using VRC.Udon.Common.Interfaces;

namespace Ptahdalia.AITrail
{
    [UdonBehaviourSyncMode(BehaviourSyncMode.NoVariableSync)]
    public class TrailAnchorGrip : UdonSharpBehaviour
    {
        public TrailSpatialAnchor anchor;
        private int releaseSequence;
        private bool offered;
        private bool fixedOnDrop;
        private Vector3 usePosition;
        private Quaternion useRotation;
        private Vector3 dropPosition;
        private Quaternion dropRotation;
        private bool offeredFixed;
        private int offers;
        private float nextOffer;

        public override bool OnOwnershipRequest(VRCPlayerApi requestingPlayer, VRCPlayerApi requestedOwner)
        {
            if (!Networking.IsNetworkSettled || !Utilities.IsValid(anchor)) return false;
            if (Utilities.IsValid(anchor.turn)) return anchor.turn._CanTransferTo(requestedOwner);
            return anchor.OriginEnabled && !anchor.Locked;
        }

        public override void OnPickup()
        {
            offered = false;
            fixedOnDrop = false;
            // The owner can commit the origin while a remote pickup request is in transit.
            if (Utilities.IsValid(anchor) && (!anchor.OriginEnabled || anchor.Locked || !anchor.CanMove) && Utilities.IsValid(anchor.pickup))
                anchor.pickup.Drop();
        }

        public override void OnPickupUseDown()
        {
            // Some bindings send Use while positioning the origin. Do not drop,
            // queue a sample or draw in response to any station pickup event.
            if (!Utilities.IsValid(anchor) || anchor.PanelStartOnly) return;
            if (!anchor.OriginEnabled || anchor.Locked || !anchor.CanMove || !Utilities.IsValid(anchor.pickup) ||
                !Networking.IsOwner(gameObject) || !anchor.pickup.IsHeld) return;
            var holder = anchor.pickup.currentPlayer;
            if (!Utilities.IsValid(holder) || !holder.isLocal) return;
            if (Networking.IsOwner(anchor.gameObject))
            {
                var player = anchor.GetComponent<TrailPlayer>();
                if (Utilities.IsValid(player)) player._RunFixed();
            }
            else
            {
                usePosition = transform.position;
                useRotation = transform.rotation;
                fixedOnDrop = true;
                anchor.pickup.Drop();
            }
        }

        public override void OnDrop()
        {
            if (!Utilities.IsValid(anchor) || Utilities.IsValid(anchor.turn) || anchor.Locked || !Networking.IsOwner(gameObject)) return;
            var writer = Networking.GetOwner(anchor.gameObject);
            if (!Utilities.IsValid(writer) || writer.isLocal) return;
            releaseSequence++;
            offered = true;
            offers = 0;
            dropPosition = fixedOnDrop ? usePosition : transform.position;
            dropRotation = fixedOnDrop ? useRotation : transform.rotation;
            offeredFixed = fixedOnDrop;
            fixedOnDrop = false;
            SendOffer();
        }

        private void SendOffer()
        {
            // Ownership and Udon messages may reach the writer in a different
            // order when somebody grabs and immediately uses the marker.
            if (offers >= 4 || !Networking.IsOwner(gameObject) || !Utilities.IsValid(anchor) ||
                anchor.Locked || !Utilities.IsValid(anchor.pickup))
            {
                offered = false;
                return;
            }
            offers++;
            nextOffer = Time.realtimeSinceStartup + (offers == 4 ? 5f : 0.8f);
            anchor.SendCustomNetworkEvent(NetworkEventTarget.Owner, nameof(TrailSpatialAnchor._OfferPlacement),
                releaseSequence, dropPosition, dropRotation, offeredFixed);
        }

        private void Update()
        {
            if (offered && Time.realtimeSinceStartup >= nextOffer) SendOffer();
        }

        [NetworkCallable(maxEventsPerSecond: 4)]
        public void _ReturnPlacement(int release)
        {
            if (!NetworkCalling.InNetworkCall || !offered || release != releaseSequence ||
                !Utilities.IsValid(anchor) || anchor.Locked || !Networking.IsOwner(gameObject)) return;
            var writer = NetworkCalling.CallingPlayer;
            if (!Utilities.IsValid(writer) || !Networking.IsOwner(writer, anchor.gameObject) ||
                !Utilities.IsValid(anchor.pickup) || anchor.pickup.IsHeld) return;
            // Only the current owner gives up a marker that is still released.
            offered = false;
            anchor.SendCustomNetworkEvent(NetworkEventTarget.Owner, nameof(TrailSpatialAnchor._ConfirmPlacement), release);
            Networking.SetOwner(writer, gameObject);
        }

        public override void OnOwnershipTransferred(VRCPlayerApi newOwner)
        {
            if (!Utilities.IsValid(newOwner) || !newOwner.isLocal) offered = false;
            if (Utilities.IsValid(anchor)) anchor._MarkerOwnerChanged(newOwner);
        }
    }
}
