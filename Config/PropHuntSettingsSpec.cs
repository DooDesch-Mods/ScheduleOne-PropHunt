using DooDesch.Localization;
using System.Globalization;
using SideHustle;

namespace PropHunt.Config
{
    /// <summary>
    /// Maps PropHunt's <see cref="PropHunt.Game.RoundSettings"/> to the Side Hustle host-form controls (one control
    /// per field). Each descriptor's Key matches the RoundSettings short key, so the form's emitted config blob is a
    /// RoundSettings blob the controller can parse directly. Defaults are seeded from the saved host preferences.
    ///
    /// The settings are ordered + tagged by Category so the host form renders them under section headers
    /// (Round / Roles &amp; Combat / Props / World); the framework's built-in lobby rows render under a "Lobby" header.
    /// </summary>
    internal static class PropHuntSettingsSpec
    {
        private static readonly CultureInfo CI = CultureInfo.InvariantCulture;

        internal static SettingDescriptor[] Build()
        {
            var w = WeaponChoices();
            return new[]
            {
                // --- Round ---
                Segmented(L10n.N("Round"), "round", L10n.N("Round mode"),         L10n.N("Continuous = auto-swap rounds; Single = one round, then the hub."), new[] { L10n.N("Continuous"), L10n.N("Single") }, PropHuntPreferences.RoundStructureRaw),
                IntSlider(L10n.N("Round"), "swap",  L10n.N("Rounds before swap"), L10n.N("Rounds to play before roles rotate."),                   1,  10,  1, null, PropHuntPreferences.RoundsBeforeSwap),
                IntSlider(L10n.N("Round"), "hide",  L10n.N("Hiding time"),        L10n.N("Seconds hiders get before hunters are released."),       5, 120,  5, "s", PropHuntPreferences.HideSeconds),
                IntSlider(L10n.N("Round"), "hunt",  L10n.N("Hunting time"),       L10n.N("Seconds hunters have to find every hider."),            30, 900, 15, "s", PropHuntPreferences.HuntSeconds),
                IntSlider(L10n.N("Round"), "end",   L10n.N("Results screen"),     L10n.N("Seconds the round-end scoreboard shows before the safehouse."), 5, 60, 1, "s", PropHuntPreferences.RoundEndSeconds),
                IntSlider(L10n.N("Round"), "taunt", L10n.N("Taunt interval"),     L10n.N("How often hiders are forced to make a sound (0 = off)."), 0, 120,  5, "s", PropHuntPreferences.TauntIntervalSeconds),
                Segmented(L10n.N("Round"), "caught",L10n.N("On catch"),           L10n.N("Spectator = sit out till round end; Infection = become a hunter."), new[] { L10n.N("Spectator"), L10n.N("Infection") }, PropHuntPreferences.CaughtBehaviorRaw),

                // --- Roles & Combat ---
                IntSlider(L10n.N("Roles & Combat"), "pph",    L10n.N("Hunter ratio"),  L10n.N("1 hunter per N players, at least one. At 4: five players = 1 hunter and 4 props, ten = 2 and 8."),            2, 10, 1, null, PropHuntPreferences.PlayersPerHunter),
                IntSlider(L10n.N("Roles & Combat"), "hiderspeed", L10n.N("Hider speed"), L10n.N("Hiders move at this % of hunter speed (100 = same)."), 70, 100, 5, "%", PropHuntPreferences.HiderSpeedPercent),
                Dropdown (L10n.N("Roles & Combat"), "weapon", L10n.N("Hunter weapon"), L10n.N("Weapon each hunter gets when the hunt starts."),
                          w.opts, w.vals,                                                                    PropHuntPreferences.HunterWeapon),
                Toggle   (L10n.N("Roles & Combat"), "ff",     L10n.N("Friendly fire"), L10n.N("Hunters can knock each other down (ragdoll, never kill)."), PropHuntPreferences.FriendlyFire),
                IntSlider(L10n.N("Roles & Combat"), "hhp",    L10n.N("Friendly hits to down"), L10n.N("Friendly-fire hits a hunter takes before being knocked down (their HP)."), 1, 10, 1, null, PropHuntPreferences.HunterHitsToDown),
                IntSlider(L10n.N("Roles & Combat"), "downb",  L10n.N("Knockdown time"),   L10n.N("Seconds a hunter is ragdolled when first knocked down."),  1, 20, 1, "s", (int)PropHuntPreferences.HunterDownBaseSeconds),
                IntSlider(L10n.N("Roles & Combat"), "downx",  L10n.N("Max knockdown time"), L10n.N("Cap on ragdoll time; each extra hit while down extends toward this."), 1, 30, 1, "s", (int)PropHuntPreferences.HunterDownMaxSeconds),

                // --- Props ---
                IntSlider(L10n.N("Props"), "hits",    L10n.N("Prop toughness"),   L10n.N("Bigger props are naturally tougher at higher values (HP per metre)."), 1, 10, 1, null, PropHuntPreferences.HitsToCatch),
                IntSlider(L10n.N("Props"), "hidermaxhp", L10n.N("Max hider HP"),  L10n.N("The most HP any prop disguise can have - size still scales HP up to this cap."), 1, 10, 1, null, PropHuntPreferences.HiderMaxHp),
                IntSlider(L10n.N("Props"), "chg",     L10n.N("Max prop changes"), L10n.N("Re-picks per round; each resets HP (0 = unlimited)."),   0, 20, 1, null, PropHuntPreferences.MaxPropChanges),
                Toggle   (L10n.N("Props"), "freechg", L10n.N("Unlimited changes while hiding"), L10n.N("Prop changes during the hiding phase are unlimited; the limit applies only once the hunt starts."), PropHuntPreferences.FreeChangesInHiding),
                Toggle   (L10n.N("Props"), "rnd",     L10n.N("Random prop [2]"),  L10n.N("Let hiders press [2] to become a random prop."),         PropHuntPreferences.AllowRandomChange),
                IntSlider(L10n.N("Props"), "decoy",   L10n.N("Decoys per prop"),  L10n.N("Decoys [Q] a hider may drop per prop (0 = off). Over a whole round you get this many per prop change, no more - so it never turns into decoy spam."),       0, 10, 1, null, PropHuntPreferences.MaxDecoys),
                IntSlider(L10n.N("Props"), "conc",    L10n.N("Concussions per prop"), L10n.N("Concussions [G] a hider may use per prop (0 = off)."), 0, 10, 1, null, PropHuntPreferences.ConcussCharges),
                IntSlider(L10n.N("Props"), "concr",   L10n.N("Concussion radius"),L10n.N("Hunters within this of a concussion get stunned."),      2, 20, 1, "m", (int)PropHuntPreferences.ConcussRadius),
                IntSlider(L10n.N("Props"), "stun",    L10n.N("Concussion stun time"), L10n.N("Seconds a concussion knocks nearby hunters down (short stun)."), 1, 10, 1, "s", (int)PropHuntPreferences.ConcussStunSeconds),
                Toggle   (L10n.N("Props"), "rmdecoy", L10n.N("Clear decoys between rounds"), L10n.N("Remove dropped decoys at round end (off = they carry over)."), PropHuntPreferences.RemoveDecoysBetweenRounds),
                Toggle   (L10n.N("Props"), "propsize", L10n.N("Hiders are prop-sized"), L10n.N("A disguised hider shrinks to their prop, so a small prop fits where a person cannot. Never bigger than normal."), PropHuntPreferences.PropSizeCollision),
                IntSlider(L10n.N("Props"), "proprot", L10n.N("Prop rotation"),    L10n.N("Force every hider into a new random prop this often, so nobody can camp one perfect spot (0 = off). Takes effect from the NEXT round - changing it mid-round would swap props on the spot."), 0, 180, 10, "s", PropHuntPreferences.PropRotationSeconds),

                // --- World ---
                IntSlider(L10n.N("World"), "area",  L10n.N("Play-area radius"),   L10n.N("Radius of the round's play area around the safehouse. Left alone, it grows with the lobby: 50m up to ten players, then 60m and five more per further five."), 50, 200, 5, "m", (int)PropHuntPreferences.PlayAreaRadius),
                IntSlider(L10n.N("World"), "feetdrop", L10n.N("Prop ground offset"), L10n.N("Where a disguise's underside sits, in centimetres below the player's root. Raise it if props hover, lower it if they sink into the floor."), 80, 120, 1, "cm", PropHuntPreferences.FeetDropCm),
                IntSlider(L10n.N("World"), "time",  L10n.N("Time of day"),        L10n.N("World time during a round (HHMM; 1200 = noon)."),        0, 2300, 100, null, PropHuntPreferences.TimeOfDay),
                Toggle   (L10n.N("World"), "freeze",L10n.N("Lock time of day"),   L10n.N("Lock the world clock during a round. Off = start at the set time, then let it run."), PropHuntPreferences.FreezeTime),
                Toggle   (L10n.N("World"), "autostart",L10n.N("Auto-start next round"),L10n.N("Automatically start the next round after a short safehouse pause. Off = start each round manually. Toggle live in the phone app."), PropHuntPreferences.AutoStartNextRound),
                Toggle   (L10n.N("World"), "goblin",L10n.N("Allow the sewer goblin"),L10n.N("Let the vanilla sewer goblin roam during a round. Turn it off if being robbed mid-hide bothers you. The sewer king is always removed either way."), PropHuntPreferences.SewerGoblin),
            };
        }

        private static SettingDescriptor IntSlider(string cat, string key, string label, string hint, float min, float max, float step, string unit, int def) =>
            new SettingDescriptor { Category = cat, Key = key, Label = label, Hint = hint, Type = SettingType.Slider, Min = min, Max = max, Step = step, WholeNumbers = true, Unit = unit, Default = def.ToString(CI) };

        private static SettingDescriptor Segmented(string cat, string key, string label, string hint, string[] options, string def) =>
            new SettingDescriptor { Category = cat, Key = key, Label = label, Hint = hint, Type = SettingType.Segmented, Options = options, Values = options, Default = def };

        private static SettingDescriptor Toggle(string cat, string key, string label, string hint, bool def) =>
            new SettingDescriptor { Category = cat, Key = key, Label = label, Hint = hint, Type = SettingType.Toggle, Default = def ? "1" : "0" };

        private static SettingDescriptor Dropdown(string cat, string key, string label, string hint, string[] options, string[] values, string def) =>
            new SettingDescriptor { Category = cat, Key = key, Label = label, Hint = hint, Type = SettingType.Dropdown, Options = options, Values = values, Default = def ?? "" };

        /// <summary>The weapon dropdown choices: "None" plus every weapon discovered from the game's item registry
        /// (cached by <see cref="WeaponCatalog"/>); falls back to a small built-in set until the cache is primed in
        /// a gameplay session.</summary>
        private static (string[] opts, string[] vals) WeaponChoices()
        {
            var opts = new System.Collections.Generic.List<string> { L10n.N("None") };
            var vals = new System.Collections.Generic.List<string> { "" };
            var weapons = WeaponCatalog.Weapons();
            if (weapons.Count > 0)
                foreach (var wkv in weapons) { opts.Add(wkv.Value); vals.Add(wkv.Key); }
            else
            {
                // The current weapon set (Golden M1911 excluded on purpose); the live registry cache supersedes this
                // and picks up any future weapons automatically once a gameplay scene has been entered.
                opts.AddRange(new[] { "Pump Shotgun", "M1911", "Revolver", "Machete", "Baseball Bat", "Frying Pan" });
                vals.AddRange(new[] { "pumpshotgun", "m1911", "revolver", "machete", "baseballbat", "fryingpan" });
            }
            return (opts.ToArray(), vals.ToArray());
        }
    }
}
