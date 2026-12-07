using DooDesch.Localization;
using UnityEngine;
using PropHunt.Game;
using PropHunt.Config;

namespace PropHunt.UI
{
    /// <summary>
    /// First-round friction killer. Decides WHEN to show a short ROLE CARD (on entering Hiding: role, objective,
    /// win condition + that role's keys, auto-dismissed after a few seconds or once you leave the safehouse) and a
    /// full controls overlay toggled by [H]. This class owns only the STATE + the content strings; the uGUI HUD
    /// (<see cref="Hud.HudRoot"/>) renders them. Every key label comes from <see cref="KeyBinds"/> so the help text
    /// can never drift from what the controllers read.
    /// </summary>
    internal sealed class Onboarding
    {
        private readonly GameModeController _ctl;
        private RoundPhase _lastPhase = RoundPhase.Lobby;
        private bool _cardActive;       // role card showing this round
        private bool _spawnCaptured;    // captured the round-start position yet?
        private Vector3 _spawnPos;      // where the local player started the round (safehouse)
        private float _cardShownAt;
        private bool _helpOpen;
        private bool _tickWarned;
        private const float CardMaxSeconds = 45f;   // safety cap so it never lingers forever if you stand still
        private const float LeaveRadius = 8f;       // dismissed once you walk this far from the safehouse spawn

        internal Onboarding(GameModeController ctl) { _ctl = ctl; }

        internal void Tick()
        {
            try
            {
                var phase = _ctl.Phase;
                if (phase == RoundPhase.Hiding && _lastPhase != RoundPhase.Hiding)
                {
                    var role = _ctl.LocalRole;
                    if (role == PlayerRole.Hider || role == PlayerRole.Hunter) { _cardActive = true; _spawnCaptured = false; _cardShownAt = Time.time; }
                }
                _lastPhase = phase;

                if (KeyBinds.Down(KeyBinds.Help)) _helpOpen = !_helpOpen;
                if (_cardActive) UpdateCardDismiss();
            }
            catch (System.Exception e)
            {
                if (!_tickWarned) { _tickWarned = true; Core.Log.Warning("onboarding tick failed: " + e.Message); }
            }
        }

        // The role card stays up until the player FIRST leaves the safehouse this round (walks LeaveRadius from the
        // round-start spot) - so there is time to actually read it - with a hard time cap as a safety net.
        private void UpdateCardDismiss()
        {
            if (Time.time - _cardShownAt > CardMaxSeconds) { _cardActive = false; return; }
            // Opening the phone is a deliberate look away from the card; it would sit over the app otherwise. The
            // same keys stay one press away under [H].
            if (PhoneState.IsOpen) { _cardActive = false; Core.Log.Msg("role card dismissed: the phone opened ([H] shows the controls)."); return; }
            var phase = _ctl.Phase;
            if (phase != RoundPhase.Hiding && phase != RoundPhase.Hunting) { _cardActive = false; return; }   // round ended
            // Once the hunt begins the hide window is over: hunters are un-blinded and the "leave the safehouse"
            // guidance no longer applies, so clear the card for BOTH roles the moment Hunting starts. During Hiding
            // a hider keeps it until they first walk out of the safehouse (below).
            if (phase == RoundPhase.Hunting) { _cardActive = false; return; }
            // hiders keep it until they first walk out of the safehouse this round
            var lp = Player.Local;
            if (lp == null) return;
            var pos = lp.transform.position;
            if (!_spawnCaptured) { _spawnPos = pos; _spawnCaptured = true; return; }   // capture the round-start spot once the body exists
            float dx = pos.x - _spawnPos.x, dz = pos.z - _spawnPos.z;
            if (dx * dx + dz * dz > LeaveRadius * LeaveRadius) _cardActive = false;
        }

        internal void Reset() { _cardActive = false; _spawnCaptured = false; _helpOpen = false; _lastPhase = RoundPhase.Lobby; }

        // ---- state read by the HUD ----
        internal bool CardActive => _cardActive;
        internal bool HelpOpen => _helpOpen;
        internal bool ShowControlsHint => _ctl.RoundActive && !_helpOpen;
        internal bool LocalIsHunter => _ctl.LocalRole == PlayerRole.Hunter;

        // ---- role-card content (key labels via KeyBinds so they never drift) ----
        internal string CardTitle => LocalIsHunter ? L10n.T("YOU ARE A HUNTER") : L10n.T("YOU ARE A HIDER");

        internal string CardGoal => LocalIsHunter
            ? L10n.T("Find and shoot the disguised props before the hunt timer runs out.")
            : L10n.T("Disguise as a prop and survive until the hunt timer runs out.");

        internal string[] CardKeys => LocalIsHunter
            ? new[]
            {
                L10n.T("[{0}]  shoot / catch   (big props take more hits)", KeyBinds.Name(KeyBinds.Catch)),
                L10n.T("You are blinded until the hunt begins."),
            }
            : new[]
            {
                L10n.T("[{0}] become what you look at      [{1}] random prop", KeyBinds.Name(KeyBinds.Become), KeyBinds.Name(KeyBinds.RandomProp)),
                L10n.T("[{0}]+mouse rotate      [{1}] slow-walk", KeyBinds.Name(KeyBinds.Rotate), KeyBinds.Name(KeyBinds.SlowWalk)),
                L10n.T("[{0}] decoy      [{1}] stun      [{2}] taunt (hold = wheel)", KeyBinds.Name(KeyBinds.Decoy), KeyBinds.Name(KeyBinds.Concussion), KeyBinds.Name(KeyBinds.Taunt)),
                L10n.T("[{0}] third-person      [{1}] prop markers on/off", KeyBinds.Name(KeyBinds.ThirdPerson), KeyBinds.Name(KeyBinds.HighlightToggle)),
            };

        internal string CardFooter => L10n.T("[{0}] controls anytime   -   leave the safehouse when you are ready", KeyBinds.Name(KeyBinds.Help));

        internal string ControlsHintText => L10n.T("[{0}] Controls", KeyBinds.Name(KeyBinds.Help));

        internal string CloseHintText => L10n.T("[{0}] close", KeyBinds.Name(KeyBinds.Help));

        // ---- [H] controls-overlay content ----
        internal string[] HelpHider => new[]
        {
            L10n.T("[{0}] become looked-at prop", KeyBinds.Name(KeyBinds.Become)),
            L10n.T("[Left click] lock the prop where it stands (mid-air too); click again to drop"),
            L10n.T("[{0}] random prop", KeyBinds.Name(KeyBinds.RandomProp)),
            L10n.T("[{0}]+mouse rotate facing", KeyBinds.Name(KeyBinds.Rotate)),
            L10n.T("[{0}] slow-walk", KeyBinds.Name(KeyBinds.SlowWalk)),
            L10n.T("[{0}] drop decoy", KeyBinds.Name(KeyBinds.Decoy)),
            L10n.T("[{0}] concussion (stun hunters)", KeyBinds.Name(KeyBinds.Concussion)),
            L10n.T("[{0}] taunt (hold = wheel)", KeyBinds.Name(KeyBinds.Taunt)),
            L10n.T("[{0}] third-person view", KeyBinds.Name(KeyBinds.ThirdPerson)),
            L10n.T("[{0}] toggle becomable-prop markers (off = blend in)", KeyBinds.Name(KeyBinds.HighlightToggle)),
        };

        internal string[] HelpHunter => new[]
        {
            L10n.T("[{0}] shoot / catch props", KeyBinds.Name(KeyBinds.Catch)),
            L10n.T("Props have HP - big props take more hits."),
            L10n.T("Blinded during the hide phase."),
        };

        internal string[] HelpSpectator => new[]
        {
            L10n.T("[{0}] follow-cam <-> freecam", KeyBinds.Name(KeyBinds.SpectatorToggle)),
            L10n.T("[{0}] next player (follow-cam)", KeyBinds.Name(KeyBinds.SpectatorNext)),
        };
    }
}
