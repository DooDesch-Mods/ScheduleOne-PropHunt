using System;
using System.Collections.Generic;
using DooDesch.Compat;
using Il2CppScheduleOne.GameTime;
using Il2CppScheduleOne.Police;
using Il2CppScheduleOne.ItemFramework;
using Reg = Il2CppScheduleOne.Registry;

namespace PropHunt.Game
{
    /// <summary>
    /// Engine-side round environment: host world setup (lock time of day + freeze, keep police ignoring
    /// players) and per-client local effects (clear own crime so no arrests, teleport into the play area,
    /// arm the local hunter). Every interop call is try/caught + best-effort so a single failure never
    /// crashes the round.
    /// </summary>
    internal static class RoundEnvironment
    {
        private static readonly HashSet<int> _suppressedOfficers = new HashSet<int>();

        /// <summary>Host: set the world to the configured time of day at round start. When
        /// <see cref="RoundSettings.FreezeTime"/> is true the clock is also frozen (locked for the whole round);
        /// otherwise it is set once and then runs normally from there.</summary>
        internal static void ApplyHostWorld(RoundSettings s)
        {
            try
            {
                var tm = NetworkSingleton<TimeManager>.Instance;
                if (tm != null) { tm.SetTime_Server(s.TimeOfDay); tm.SetTimeSpeedMultiplier(s.FreezeTime ? 0f : 1f); }
                Core.Log.Msg($"world: time set to {s.TimeOfDay}{(s.FreezeTime ? ", progression frozen" : ", progression running")}.");
                SetSewerGoblin(s.SewerGoblin);
                SetSewerKing(false);
                UnlockSewer();
            }
            catch (Exception e) { Core.Log.Warning("ApplyHostWorld failed: " + e.Message); }
        }

        /// <summary>Host: resume normal time when the session ends.</summary>
        internal static void RestoreWorld()
        {
            try { var tm = NetworkSingleton<TimeManager>.Instance; if (tm != null) tm.SetTimeSpeedMultiplier(1f); } catch { }
            _suppressedOfficers.Clear();
            SetSewerGoblin(true);
            SetSewerKing(true);
        }

        /// <summary>
        /// Take the Sewer Key out of the equation for the round.
        ///
        /// A round runs in a fresh scratch world, where SewerLoader starts with isSewerUnlocked = false. Access then
        /// hangs entirely on the door happening to stand OPEN: the moment one is closed - by us, by a player, by
        /// anything - SewerDoorController demands a key nobody in a brand-new world can have, and it demands it from
        /// every side. That is how a hider ends up sealed in and unreachable while nobody can follow.
        ///
        /// Called on EVERY machine, not just the host, and that matters: the RPC is RunLocally, so it sets the flag on
        /// the caller and on the server, but not on the other clients - vanilla gets away with that because the player
        /// who used the key is also standing at an open door. Each client asking for itself is what makes the sewer
        /// readable the same way everywhere.
        ///
        /// Nothing to restore: the scratch world is discarded when the session ends.
        /// </summary>
        internal static void UnlockSewer()
        {
            try
            {
                var mgr = NetworkSingleton<Il2CppScheduleOne.Map.SewerManager>.Instance;
                if (mgr == null || mgr.IsSewerUnlocked) return;
                mgr.SetSewerUnlocked_Server();
                Core.Log.Msg("world: sewer unlocked for the round (no key needed).");
            }
            catch (Exception e) { Core.Log.Warning("could not unlock the sewer: " + e.Message); }
        }

        private static bool _goblinDisabled;
        private static bool _kingDisabled;

        /// <summary>
        /// Host: park the sewer king for the round. Unlike the goblin this has no setting, because there is nothing to
        /// weigh: he is a boss who attacks on sight, a hider disguised as a crate cannot fight or flee him, and he
        /// wanders into the safehouse area where rounds start. Nobody plays PropHunt for him.
        ///
        /// Deactivating the GameObject is vanilla's own move - SewerManager.DisableSewerKing does exactly this.
        /// </summary>
        internal static void SetSewerKing(bool enabled)
        {
            if (enabled && !_kingDisabled) return;   // nothing to restore
            try
            {
                var mgr = NetworkSingleton<Il2CppScheduleOne.Map.SewerManager>.Instance;
                var npc = mgr != null ? mgr.SewerKingNPC : null;
                if (npc == null || npc.gameObject == null) return;
                if (npc.gameObject.activeSelf == enabled) { _kingDisabled = !enabled; return; }
                npc.gameObject.SetActive(enabled);
                _kingDisabled = !enabled;
                Core.Log.Msg($"world: sewer king {(enabled ? "restored" : "disabled for the round")}.");
            }
            catch (Exception e) { Core.LogDebug("SetSewerKing failed: " + e.Message); }
        }

        /// <summary>
        /// Host: switch the vanilla sewer goblin off for the round. It is a hostile scene NPC that deploys on its own
        /// (SewerManager holds the reference; the goblin rolls for a deployment on the minute pass), robs whoever it
        /// reaches and fights back - none of which a hider disguised as a crate can answer. Vanilla itself parks the
        /// sewer king exactly this way, by deactivating the NPC's GameObject.
        ///
        /// Host-authoritative and idempotent; safe to call when the sewers were never loaded.
        /// </summary>
        internal static void SetSewerGoblin(bool enabled)
        {
            if (enabled && !_goblinDisabled) return;   // nothing to restore
            try
            {
                var mgr = NetworkSingleton<Il2CppScheduleOne.Map.SewerManager>.Instance;
                var npc = mgr != null ? mgr.SewerGoblinNPC : null;
                if (npc == null || npc.gameObject == null) return;
                if (npc.gameObject.activeSelf == enabled) { _goblinDisabled = !enabled; return; }
                npc.gameObject.SetActive(enabled);
                _goblinDisabled = !enabled;
                Core.Log.Msg($"world: sewer goblin {(enabled ? "restored" : "disabled for the round")}.");
            }
            catch (Exception e) { Core.LogDebug("SetSewerGoblin failed: " + e.Message); }
        }

        /// <summary>Dev/curation: lock the world to a bright time of day (HHMM) and freeze progression so props
        /// are clearly lit for review. Host-authoritative; no-op/safe off-host.</summary>
        internal static void LockTimeOfDay(int hhmm)
        {
            try { var tm = NetworkSingleton<TimeManager>.Instance; if (tm != null) { tm.SetTime_Server(hhmm); tm.SetTimeSpeedMultiplier(0f); } }
            catch (Exception e) { Core.LogDebug("LockTimeOfDay failed: " + e.Message); }
        }

        /// <summary>Resume normal time progression (pair with <see cref="LockTimeOfDay"/>).</summary>
        internal static void RestoreTimeProgression()
        {
            try { var tm = NetworkSingleton<TimeManager>.Instance; if (tm != null) tm.SetTimeSpeedMultiplier(1f); }
            catch (Exception e) { Core.LogDebug("RestoreTimeProgression failed: " + e.Message); }
        }

        /// <summary>Host: make police ignore players (applied once per officer; cheap to call each tick).</summary>
        internal static void SuppressPolice()
        {
            try
            {
                var officers = PoliceOfficer.Officers;
                if (officers == null) return;
                for (int i = 0; i < officers.Count; i++)
                {
                    var o = officers[i];
                    if (o == null) continue;
                    int id = o.GetInstanceID();
                    if (_suppressedOfficers.Contains(id)) continue;
                    o.SetIgnorePlayers(true);
                    _suppressedOfficers.Add(id);
                }
            }
            catch (Exception e) { Core.LogDebug("SuppressPolice failed: " + e.Message); }
        }

        /// <summary>
        /// All clients: keep the LOCAL player crime-free so NPCs/police never engage or arrest.
        ///
        /// Both calls are guarded, because this runs every frame of every round and neither vanilla method checks
        /// whether it has anything to do. <c>SetPursuitLevel</c> is the expensive one: it is a RELIABLE ServerRpc
        /// (RunLocally, no ownership check) that fires unconditionally, so calling it for a level that is already None
        /// sent one reliable RPC per client per frame at the host - about 660 a second in a twelve-player lobby - and
        /// each one made the host write a Debug.Log line naming the player, on top of a scene-name string compare and
        /// a crime-HUD refresh per call. That is the lag in a big lobby, and it was there at two players as well, just
        /// small enough to hide (PlayerCrimeData.cs:278-316, 643-684 in the 0.4.6f11 decompile).
        ///
        /// Reading the level first costs one interop call and nothing on the wire. When the host does believe the
        /// player is wanted it pushes the SyncVar back down and this fires again - which is exactly the intent.
        /// </summary>
        internal static void ClearLocalCrime()
        {
            try
            {
                var p = Player.Local;
                var cd = p != null ? p.CrimeData : null;
                if (cd == null) return;
                var crimes = cd.Crimes;
                if (crimes != null && crimes.Count > 0) cd.ClearCrimes();
                // EPursuitLevel is nested in PlayerCrimeData on 0.4.7 and top-level on 0.4.8, so it is never named here.
                // None is 0 in both enums; SetPursuitLevel is called with the enum type the running game declares.
                if (GameCompat.Get<int>(cd, "CurrentPursuitLevel") != 0)
                {
                    var setLevel = GameCompat.FindMethod(cd.GetType(), new[] { "SetPursuitLevel" }, 1);
                    if (setLevel == null) Core.Log.Warning("ClearLocalCrime: SetPursuitLevel not found; pursuit level left as is");
                    else setLevel.Invoke(cd, new[] { System.Enum.ToObject(setLevel.GetParameters()[0].ParameterType, 0) });
                }
            }
            catch (Exception e) { Core.LogDebug("ClearLocalCrime failed: " + e.Message); }
        }

        /// <summary>Local: teleport the local player into the play area, spread on a small deterministic ring.</summary>
        internal static void TeleportLocalInto(float x, float y, float z, ulong steamId)
        {
            float ang = (steamId % 360UL) * UnityEngine.Mathf.Deg2Rad;
            float r = 3f + (steamId % 4UL);
            TeleportLocalTo(new UnityEngine.Vector3(x + UnityEngine.Mathf.Cos(ang) * r, y, z + UnityEngine.Mathf.Sin(ang) * r));
        }

        /// <summary>Local: teleport the local player to a world position behind an eye-blink (eyes close -> move ->
        /// eyes open) so the jump reads as a natural blink instead of a hard cut. The move itself happens while the
        /// screen is black; falls back to an instant move if the eyelid overlay isn't ready. Every gameplay teleport
        /// (round start, safehouse entry / map switch, out-of-bounds recenter) funnels through here.</summary>
        internal static void TeleportLocalTo(UnityEngine.Vector3 pos)
            => PropHunt.View.EyeBlink.Teleport(() => TeleportLocalToInstant(pos));

        /// <summary>As <see cref="TeleportLocalTo(UnityEngine.Vector3)"/>, but also faces the player at <paramref
        /// name="yaw"/> - applied inside the shut window so the view snap is hidden by the blink too.</summary>
        internal static void TeleportLocalTo(UnityEngine.Vector3 pos, float yaw)
            => PropHunt.View.EyeBlink.Teleport(() =>
            {
                TeleportLocalToInstant(pos);
                try { var lp = Player.Local; if (lp != null) lp.transform.rotation = UnityEngine.Quaternion.Euler(0f, yaw, 0f); } catch { }
            });

        /// <summary>Local: move the local player to a world position via the game's PlayerTeleporter (the proven path
        /// that keeps the CharacterController/network position consistent), with a transform fallback. No blink - used
        /// as the "shut window" action of <see cref="TeleportLocalTo(UnityEngine.Vector3)"/> and by the dev spawn
        /// editor (which teleports rapidly while authoring and must not blink each time).</summary>
        internal static void TeleportLocalToInstant(UnityEngine.Vector3 pos)
        {
            try
            {
                var p = Player.Local;
                if (p == null) return;
                var tp = p.GetComponent<PlayerTeleporter>();
                if (tp != null)
                {
                    var go = new UnityEngine.GameObject("ph_tp");
                    go.transform.position = pos;
                    tp.Teleport(go.transform);
                    UnityEngine.Object.Destroy(go);
                }
                else
                {
                    p.transform.position = pos;   // fallback if the teleporter component isn't present
                }
                Core.LogDebug($"teleported local player to ({pos.x:F0},{pos.y:F0},{pos.z:F0}).");
            }
            catch (Exception e) { Core.LogDebug("teleport failed: " + e.Message); }
        }

        // Live-switchable feet-Y modes ([4]/[5] cycle) so we can find the one that handles jump/stairs AND
        // stays consistent across host/client. The default (Follow) tracks the player's replicated position +
        // the owner's capsule offset, so it rides jumps/stairs and matches on every client.
        internal static int GroundMode = 3;   // default: "fixed" - flat offset below the capsule centre. Identical
                                               // on host+client (uses only the replicated position) and the
                                               // capsule bottom sits above the visual feet, so the other modes float.
        internal const int GroundModeCount = 4;
        /// <summary>Metres below the player root to the feet. Seeded from the host's synced FeetDropCm setting (see
        /// ApplyHostWorld), so the host can dial prop hover out mid-session instead of it needing a new build.</summary>
        internal static float FixedFeetDrop = 0.97f;
        internal static string GroundModeName =>
            GroundMode == 1 ? "capsule" : GroundMode == 2 ? "floor-ray" : GroundMode == 3 ? "fixed" : "follow";
        private static float _localFeetOffset = -1.0f;

        /// <summary>A player's vertical world scale, clamped to something sane. PropHunt shrinks a disguised hider
        /// to their prop's size (Player.SetScale), so anything measured in metres off the player root has to be
        /// scaled by this or it is wrong by however much they shrank.</summary>
        internal static float PlayerScaleY(Player p)
        {
            try
            {
                float s = p != null ? p.transform.lossyScale.y : 1f;
                return s > 0.01f ? s : 1f;
            }
            catch { return 1f; }
        }

        /// <summary>Take the host's synced ground offset. Called on every machine (settings arrive with the state), not
        /// just the host, because each client places every disguise itself.</summary>
        internal static void ApplyFeetDrop(RoundSettings s)
        {
            if (s == null) return;
            FixedFeetDrop = UnityEngine.Mathf.Clamp(s.FeetDropCm, 80, 120) / 100f;
        }

        /// <summary>World-Y of a player's feet, per the current <see cref="GroundMode"/>.</summary>
        internal static float FeetY(Player p)
        {
            if (p == null) return 0f;
            UnityEngine.Vector3 pos = p.transform.position;

            // keep the capsule offset (feet relative to the root) fresh from the LOCAL player's own capsule -
            // reliable, and the same shape for every player. Used by the "follow" mode for all players.
            try
            {
                var lp = Player.Local;
                if (lp != null) { var lcc = lp.GetComponentInChildren<UnityEngine.CharacterController>(); if (lcc != null) _localFeetOffset = lcc.bounds.min.y - lp.transform.position.y; }
            }
            catch { }

            switch (GroundMode)
            {
                case 1:   // capsule: this player's own CharacterController bottom (tracks everything; unreliable for remotes on the host)
                    try { var cc = p.GetComponentInChildren<UnityEngine.CharacterController>(); if (cc != null) return cc.bounds.min.y; } catch { }
                    return pos.y + _localFeetOffset;
                case 2:   // floor-ray: raycast down to the floor, skipping the player (pins to ground - bad for jumps)
                    return FloorRaycastY(pos);
                case 3:   // fixed: a flat, tuned offset below the capsule centre (consistent host+client)
                    // Scaled with the player: a hider shrunk to their prop's size has their feet correspondingly
                    // closer to their root, and a drop tuned for a full-size body would bury the prop in the floor.
                    return pos.y - FixedFeetDrop * PlayerScaleY(p);
                default:  // follow (0): replicated position + the owner's capsule offset -> rides jumps/stairs, consistent
                    return pos.y + _localFeetOffset;
            }
        }

        private static float FloorRaycastY(UnityEngine.Vector3 pos)
        {
            try
            {
                UnityEngine.RaycastHit[] hits = UnityEngine.Physics.RaycastAll(pos + UnityEngine.Vector3.up * 0.3f, UnityEngine.Vector3.down, 5f);
                if (hits != null && hits.Length > 0)
                {
                    System.Array.Sort(hits, (System.Comparison<UnityEngine.RaycastHit>)((a, b) => a.distance.CompareTo(b.distance)));
                    for (int i = 0; i < hits.Length; i++)
                    {
                        var c = hits[i].collider;
                        if (c == null) continue;
                        if (c.GetComponentInParent<Player>() != null) continue;
                        return hits[i].point.y;
                    }
                }
            }
            catch { }
            return pos.y - 1.0f;
        }

        /// <summary>Local: give the local hunter a weapon (self-discovering via the item registry).</summary>
        internal static void GiveWeapon(string id)
        {
            if (string.IsNullOrEmpty(id)) return;
            try
            {
                var inv = PlayerSingleton<PlayerInventory>.Instance;
                if (inv == null) return;
                if (inv.GetAmountOfItem(id) > 0) return;   // already armed - AddItemToInventory is additive, never stack a 2nd weapon
                ItemDefinition def = null;
                try { def = Reg.GetItem(id); } catch { }
                if (def == null) { Core.Log.Warning($"weapon '{id}' not in the item registry."); return; }
                var inst = def.GetDefaultInstance(1);
                if (inst != null && inv.CanItemFitInInventory(inst, 1))
                {
                    // normal magazine; the weapon-reload patches refill the clip on reload (no magazine item
                    // needed) so the hunter reloads normally but never runs out.
                    inv.AddItemToInventory(inst);
                    Core.Log.Msg($"armed hunter with '{id}'.");
                }
            }
            catch (Exception e) { Core.Log.Warning("GiveWeapon failed: " + e.Message); }
        }

        /// <summary>Local: strip the hunter weapon from the local inventory and holster it cleanly. RemoveAmountOfItem
        /// routes through ChangeQuantity(-n) -> ClearStoredInstance at zero, which runs HotbarSlot.Unequip() and
        /// destroys the live viewmodel, so a player who stops being a hunter keeps no gun and no ghost weapon.</summary>
        internal static void RemoveWeapon(string id)
        {
            if (string.IsNullOrEmpty(id)) return;
            try
            {
                var inv = PlayerSingleton<PlayerInventory>.Instance;
                if (inv == null) return;
                if (inv.GetAmountOfItem(id) == 0) return;   // nothing to strip (idempotent)
                inv.RemoveAmountOfItem(id, 99u);
                Core.Log.Msg($"disarmed former hunter ('{id}').");
            }
            catch (Exception e) { Core.Log.Warning("RemoveWeapon failed: " + e.Message); }
        }
    }
}
