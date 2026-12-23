using System;
using System.IO;
using System.Runtime.Serialization.Json;
using System.Text;

namespace DodoExpress.Core
{
    public static class JsonFile
    {
        public static T Read<T>(Stream stream)
        {
            var value = new DataContractJsonSerializer(typeof(T)).ReadObject(stream);
            return value is T t ? t : throw new InvalidDataException("Arquivo vazio.");
        }

        public static T Read<T>(string path)
        {
            using (var stream = File.OpenRead(path)) return Read<T>(stream);
        }

        public static void Write<T>(Stream stream, T value)
        {
            using (var writer = JsonReaderWriterFactory.CreateJsonWriter(stream, new UTF8Encoding(false), false, true, "  "))
                new DataContractJsonSerializer(typeof(T)).WriteObject(writer, value);
        }

        /// <summary>
        /// Grava num arquivo temporário e só então troca, deixando a versão anterior em .bak:
        /// uma queda de energia no meio da gravação não perde o cadastro.
        /// </summary>
        public static void WriteSafely<T>(string path, T value)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            var temp = path + ".tmp";
            using (var stream = new FileStream(temp, FileMode.Create, FileAccess.Write))
            {
                Write(stream, value);
                stream.Flush(true);
            }
            if (File.Exists(path)) File.Replace(temp, path, path + ".bak");
            else File.Move(temp, path);
        }

        /// <summary>Lê o arquivo ou, se ele estiver danificado, a cópia .bak. Nulo quando nenhum dos dois serve.</summary>
        public static T? ReadSafely<T>(string path) where T : class
        {
            foreach (var file in new[] { path, path + ".bak" })
            {
                if (!File.Exists(file)) continue;
                try { return Read<T>(file); }
                catch (Exception e) when (!(e is UnauthorizedAccessException)) { }
            }
            return null;
        }
    }
}
