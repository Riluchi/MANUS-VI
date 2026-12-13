// Substitute only the UdonSharp base class and sync annotation for this CLR comparison.
using System;

namespace UdonSharp
{
    public class UdonSharpBehaviour {}
    public enum BehaviourSyncMode { None }
    public class UdonBehaviourSyncModeAttribute : Attribute
    {
        public UdonBehaviourSyncModeAttribute(BehaviourSyncMode value) {}
    }
}

public static class ParserRunner
{
    public static void Main()
    {
        string input;
        while ((input = Console.ReadLine()) != null)
        {
            string[] fields = input.Split('|');
            var parser = new TrailInput();
            parser.spatial = fields[0] == "3";
            parser.lettering = true;
            parser.extendedStrokeLimit = !parser.spatial;
            string text = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(fields[1]));
            if (!parser._Parse(text))
            {
                Console.WriteLine("ERR|" + parser.error);
                continue;
            }

            Console.Write("OK|" + parser.strokeCount + "|" + parser.pointCount + "|");
            for (int i = 0; i < parser.strokeCount; i++)
            {
                if (i > 0) Console.Write(";");
                for (int j = 0; j < parser.strokeLength[i]; j++)
                {
                    if (j > 0) Console.Write(",");
                    int k = parser.strokeStart[i] + j;
                    Console.Write(parser.pointX[k] + " " + parser.pointY[k]);
                    if (parser.spatial) Console.Write(" " + parser.pointZ[k]);
                }
            }
            Console.WriteLine();
        }
    }
}
