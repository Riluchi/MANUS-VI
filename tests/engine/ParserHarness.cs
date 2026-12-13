// CLR-only harness. Compile alongside the project's actual TrailInput.cs.
using System;
using System.Text;

namespace UdonSharp
{
    public class UdonSharpBehaviour { }
    public enum BehaviourSyncMode { None }
    public class UdonBehaviourSyncModeAttribute : Attribute
    {
        public UdonBehaviourSyncModeAttribute(BehaviourSyncMode mode) { }
    }
}

public static class ParserHarness
{
    private static string Dump(TrailInput parser)
    {
        var output = new StringBuilder();
        for (int stroke = 0; stroke < parser.strokeCount; stroke++)
        {
            if (stroke > 0) output.Append('\n');
            int start = parser.strokeStart[stroke];
            for (int i = 0; i < parser.strokeLength[stroke]; i++)
            {
                int point = start + i;
                output.Append(i == 0 ? "D " : "M ");
                output.Append(parser.pointX[point]).Append(' ').Append(parser.pointY[point]);
                if (parser.spatial) output.Append(' ').Append(parser.pointZ[point]);
                output.Append('\n');
            }
            output.Append('U');
        }
        return Convert.ToBase64String(Encoding.UTF8.GetBytes(output.ToString()));
    }

    public static void Main()
    {
        System.Threading.Thread.CurrentThread.CurrentCulture = System.Globalization.CultureInfo.InvariantCulture;
        var parser = new TrailInput();
        string row;
        while ((row = Console.ReadLine()) != null)
        {
            parser.lettering = true;
            parser.spatial = row[0] == '3';
            parser.extendedStrokeLimit = !parser.spatial;
            var data = Encoding.UTF8.GetString(Convert.FromBase64String(row.Substring(1)));
            if (parser._Parse(data)) Console.WriteLine(Dump(parser));
            else Console.WriteLine("!" + parser.error);
        }
    }
}
