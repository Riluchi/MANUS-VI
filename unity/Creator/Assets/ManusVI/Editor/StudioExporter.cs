// Copyright (c) 2026 Riluchi. SPDX-License-Identifier: MIT
#if UNITY_EDITOR
using System;
using System.IO;
using System.Security.Cryptography;
using UnityEditor;
using UnityEngine;

namespace ManusVI.Editor
{
    public static class StudioExporter
    {
        public const string MenuPath = "Tools/MANUS-VI/Export Drawing Studio ZIP...";
        public const string FileName = "manus-vi-studio.zip";
        private const string Payload = "Assets/ManusVI/Editor/manus-vi-studio.zip.bytes";
        private const string ExpectedSHA256 = "5ed88ab39f81f872e8eb72dd03d70ea549d19e9a00c8105a58b3ac1d31e8b6fc";

        [MenuItem(MenuPath)]
        public static void Export()
        {
            const string title = "MANUS-VI Drawing Studio";
            string folder = EditorUtility.OpenFolderPanel("Drawing Studio ZIP の保存先を選択", "", "");
            if (string.IsNullOrEmpty(folder)) return;
            try
            {
                string file = WriteToFolder(folder);
                EditorUtility.DisplayDialog(title,
                    "ZIP を保存しました。\n" + file + "\n\nZIP 全体を展開し、README.md をご覧ください。", "OK");
            }
            catch (Exception error)
            {
                EditorUtility.DisplayDialog(title, "ZIP を保存できませんでした。\n" + error.Message, "OK");
            }
        }

        internal static string WriteToFolder(string folder)
        {
            if (string.IsNullOrEmpty(folder)) return null;
            if (!Path.IsPathRooted(folder) || !Directory.Exists(folder))
                throw new DirectoryNotFoundException("保存先のフォルダーが見つかりません。");

            var payload = AssetDatabase.LoadAssetAtPath<TextAsset>(Payload);
            if (payload == null)
                throw new FileNotFoundException("同梱 ZIP がありません。Creator 版をすべて読み込んでください。", Payload);

            byte[] bytes = payload.bytes;
            Verify(bytes);
            string target = Path.Combine(Path.GetFullPath(folder), FileName);
            if (File.Exists(target) || Directory.Exists(target))
                throw new IOException("同名のファイルまたはフォルダーがあります。別の保存先を選んでください。");

            // A failed write leaves no partial ZIP. File.Move also refuses a destination
            // created after the collision check. Only our newly created temp file is removed.
            string temporary = Path.Combine(folder, ".manus-vi-" + Guid.NewGuid().ToString("N") + ".tmp");
            bool created = false;
            try
            {
                using (var file = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                {
                    created = true;
                    file.Write(bytes, 0, bytes.Length);
                    file.Flush(true);
                }
                File.Move(temporary, target);
                created = false;
                return target;
            }
            finally
            {
                if (created) File.Delete(temporary);
            }
        }

        internal static void Verify(byte[] bytes)
        {
            using (var sha = SHA256.Create())
            {
                string digest = BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-", "").ToLowerInvariant();
                if (digest != ExpectedSHA256)
                    throw new InvalidDataException("ZIP の SHA-256 が一致しません。Creator 版を再取得してください。");
            }
        }
    }
}
#endif
