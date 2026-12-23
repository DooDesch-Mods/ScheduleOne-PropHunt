using System;
using System.Collections.Generic;
using Il2CppScheduleOne.DevUtilities;
using Il2CppScheduleOne.UI.Phone.ContactsApp;
using Il2CppScheduleOne.UI.Phone.Delivery;
using Il2CppScheduleOne.UI.Phone.Messages;
using Il2CppScheduleOne.UI.Phone.ProductManagerApp;
using PropHunt.Game;
using UnityEngine;
using UnityEngine.UI;

namespace PropHunt.Patches
{
    /// <summary>
    /// Hides the phone apps a PropHunt round has no use for: Messages, Products, Contacts, Dealers, Deliveries. They
    /// belong to the business the round is not about, and a hider tapping through them is a hider not hiding. The map,
    /// the gamemode app and WhatsDab stay.
    ///
    /// An icon is a prefab clone that carries its app's AppIcon sprite in "Mask/Image" (HomeScreen.GenerateAppIcon), and
    /// that sprite identifies the app. The caption does not: 0.4.8 translates it into the player's language.
    ///
    /// Every icon we hide is remembered, so leaving the round puts back exactly what we took away - and nothing else.
    /// The container is rebuilt when the phone is reopened, so this runs per frame and compares before touching.
    /// </summary>
    internal static class PhoneAppVisibility
    {
        /// <summary>Instance ids of the unwanted apps' icon sprites, read from the apps once the phone has them all.</summary>
        private static readonly HashSet<int> Unwanted = new HashSet<int>();
        private const int UnwantedApps = 5;
        private static int _homeId;

        private static readonly List<GameObject> _hidden = new List<GameObject>();
        private static bool _applied;

        internal static int HiddenCount => _hidden.Count;

        /// <summary>Pumped every frame from the controller. Cheap: it walks at most a dozen icons and only calls
        /// SetActive when the state actually differs.</summary>
        internal static void Tick(bool roundActive)
        {
            if (roundActive) Hide();
            else if (_applied) Restore();
        }

        private static void Hide()
        {
            try
            {
                var home = PlayerSingleton<Il2CppScheduleOne.UI.Phone.HomeScreen>.Instance;
                var container = home != null ? home.appIconContainer : null;
                if (container == null) return;
                if (_homeId != home.GetInstanceID() || Unwanted.Count < UnwantedApps) ReadUnwanted(home.GetInstanceID());

                int n = container.childCount;
                for (int i = 0; i < n; i++)
                {
                    var icon = container.GetChild(i);
                    if (icon == null) continue;
                    var go = icon.gameObject;
                    if (!go.activeSelf) continue;                 // already hidden (by us or by the game)
                    if (!Unwanted.Contains(PictureOf(icon))) continue;
                    go.SetActive(false);
                    _hidden.Add(go);
                    _applied = true;
                    Core.LogDebug($"phone app {_hidden.Count} of {UnwantedApps} hidden for the round");
                }
            }
            catch (Exception e) { Core.LogDebug("hiding phone apps failed: " + e.Message); }
        }

        private static void Restore()
        {
            for (int i = 0; i < _hidden.Count; i++)
            {
                try { if (_hidden[i] != null) _hidden[i].SetActive(true); }
                catch (Exception e) { Core.LogDebug("restoring a phone app failed: " + e.Message); }
            }
            _hidden.Clear();
            _applied = false;
        }

        private static void ReadUnwanted(int homeId)
        {
            _homeId = homeId;
            Unwanted.Clear();
            Add(PlayerSingleton<MessagesApp>.Instance?.AppIcon);
            Add(PlayerSingleton<ProductManagerApp>.Instance?.AppIcon);
            Add(PlayerSingleton<ContactsApp>.Instance?.AppIcon);
            Add(PlayerSingleton<DealerManagementApp>.Instance?.AppIcon);
            Add(PlayerSingleton<DeliveryApp>.Instance?.AppIcon);
        }

        private static void Add(Sprite picture)
        {
            if (picture != null) Unwanted.Add(picture.GetInstanceID());
        }

        /// <summary>Instance id of the icon's picture. 0 when the clone has no picture - a shape change in the prefab
        /// then hides nothing instead of hiding the wrong app.</summary>
        private static int PictureOf(Transform icon)
        {
            var image = icon.Find("Mask/Image");
            var picture = image != null ? image.GetComponent<Image>() : null;
            return picture != null && picture.sprite != null ? picture.sprite.GetInstanceID() : 0;
        }
    }
}
