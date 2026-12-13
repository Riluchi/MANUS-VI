using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.SceneManagement;

namespace Ptahdalia.AITrail.Editor
{
    public static class ManusPlacement
    {
        private const string Menu = "Tools/MANUS-VI/Add Drawing Station";

        [MenuItem(Menu)]
        public static void Place()
        {
            var scene = SceneManager.GetActiveScene();
            if (!scene.IsValid() || !scene.isLoaded || PrefabStageUtility.GetCurrentPrefabStage() != null)
                return;
            var prefab = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/AITrail/Station/MANUS-VI.prefab");
            if (!prefab)
            {
                Debug.LogError("MANUS-VI.prefab could not be found under Assets/AITrail/Station.");
                return;
            }
            var station = (GameObject)PrefabUtility.InstantiatePrefab(prefab, scene);
            Undo.RegisterCreatedObjectUndo(station, "Add drawing station");
            if (!Object.FindObjectOfType<EventSystem>())
            {
                var events = new GameObject("EventSystem", typeof(EventSystem), typeof(StandaloneInputModule));
                Undo.RegisterCreatedObjectUndo(events, "Add drawing station UI event system");
            }
            Selection.activeGameObject = station;
            EditorSceneManager.MarkSceneDirty(scene);
        }

        [MenuItem(Menu, true)]
        private static bool CanPlace()
        {
            return !EditorApplication.isPlayingOrWillChangePlaymode && PrefabStageUtility.GetCurrentPrefabStage() == null;
        }
    }
}
