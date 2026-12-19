using System;
using System.IO;
using System.IO.Compression;

internal static class Bundle
{
    // Each executable has its own immutable runtime. An incomplete extraction
    // cannot become the active folder even if Windows closes mid-launch.
    public static string Prepare()
    {
        var assembly = typeof(Bundle).Assembly;
        var baseDir = Path.Combine(KeyStore.Root, "versions");
        var path = Path.Combine(baseDir, assembly.ManifestModule.ModuleVersionId.ToString("N"));
        if (File.Exists(Path.Combine(path, "python.exe"))) return path;
        Directory.CreateDirectory(baseDir);
        string staging = Path.Combine(baseDir, "unpacking-" + Guid.NewGuid().ToString("N"));
        try
        {
            using (var stream = assembly.GetManifestResourceStream("TeachingAgent.Payload"))
            using (var zip = new ZipArchive(stream, ZipArchiveMode.Read))
                zip.ExtractToDirectory(staging);
            try { Directory.Move(staging, path); }
            catch (IOException) { if (!File.Exists(Path.Combine(path, "python.exe"))) throw; }
        }
        finally
        {
            if (Directory.Exists(staging)) Directory.Delete(staging, true);
        }
        return path;
    }
}
