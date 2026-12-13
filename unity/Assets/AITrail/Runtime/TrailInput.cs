using UdonSharp;

[UdonBehaviourSyncMode(BehaviourSyncMode.None)]
public class TrailInput : UdonSharpBehaviour
{
    public const int MaxCharacters = 2048;
    public const int MaxPoints = 128;
    public const int MaxStrokes = 16;
    public bool lettering;
    // XYZ values are millimetres relative to the first pen-down position.
    public bool spatial;
    public bool extendedStrokeLimit;
    public int CoordinateMax { get { return lettering || spatial ? 999 : 100; } }
    private const int InvalidCoordinate = -1000;

    // Array entries are readable only below the published counts.
    [System.NonSerialized] public int[] pointX = new int[MaxPoints];
    [System.NonSerialized] public int[] pointY = new int[MaxPoints];
    [System.NonSerialized] public int[] pointZ = new int[MaxPoints];
    [System.NonSerialized] public int[] strokeStart = new int[MaxStrokes];
    [System.NonSerialized] public int[] strokeLength = new int[MaxStrokes];
    [System.NonSerialized] public int pointCount;
    [System.NonSerialized] public int strokeCount;
    [System.NonSerialized] public string error;

    public bool _Parse(string source)
    {
        pointCount = 0;
        strokeCount = 0;
        error = "";
        if (source == null || source.Length == 0) return Reject(1, "Input is empty");
        bool largeDrawing = lettering || spatial;
        int characterLimit = largeDrawing ? 24576 : MaxCharacters;
        int pointLimit = largeDrawing ? 2048 : MaxPoints;
        int strokeLimit = largeDrawing ? (extendedStrokeLimit ? 512 : 256) : MaxStrokes;
        if (source.Length > characterLimit) return Reject(1, "Limit is " + characterLimit + " characters");
        if (pointX.Length < pointLimit)
        {
            pointX = new int[pointLimit];
            pointY = new int[pointLimit];
            pointZ = new int[pointLimit];
        }
        if (strokeStart.Length < strokeLimit)
        {
            strokeStart = new int[strokeLimit];
            strokeLength = new int[strokeLimit];
        }

        int points = 0;
        int strokes = 0;
        int start = 0;
        int line = 0;
        bool down = false;
        while (start < source.Length)
        {
            line++;
            int newline = source.IndexOf('\n', start);
            int end = newline < 0 ? source.Length : newline;
            if (newline >= 0 && end > start && source[end - 1] == '\r') end--;
            if (end == start) return Reject(line, "Empty command");

            char command = source[start];
            if (command == 'U')
            {
                if (end != start + 1) return Reject(line, "Use U without coordinates");
                if (!down) return Reject(line, "Pen is already up");
                int length = points - strokeStart[strokes];
                if (length < 2) return Reject(line, "Stroke needs at least two points");
                strokeLength[strokes] = length;
                strokes++;
                down = false;
            }
            else
            {
                if (command != 'D' && command != 'M') return Reject(line, "Unknown command");
                if (command == 'D' && down) return Reject(line, "Finish the open stroke with U");
                if (command == 'M' && !down) return Reject(line, "Begin the stroke with D");
                if (strokes >= strokeLimit) return Reject(line, "Limit is " + strokeLimit + " strokes");
                if (points >= pointLimit) return Reject(line, "Limit is " + pointLimit + " points");
                if (down && points - strokeStart[strokes] >= MaxPoints) return Reject(line, "Limit is 128 points per stroke");
                int commandLength = end - start;
                if (commandLength < (spatial ? 7 : 5) || commandLength > (spatial ? 16 : 9) || source[start + 1] != ' ')
                    return Reject(line, spatial ? "Use D x y z or M x y z" : "Use D x y or M x y");
                int firstSpace = NextSpace(source, start + 2, end);
                int secondSpace = spatial ? NextSpace(source, firstSpace + 1, end) : end;
                int x = ReadCoordinate(source, start + 2, firstSpace);
                int y = ReadCoordinate(source, firstSpace + 1, secondSpace);
                int z = spatial ? ReadCoordinate(source, secondSpace + 1, end) : 0;
                if (x == InvalidCoordinate || y == InvalidCoordinate || z == InvalidCoordinate)
                    return Reject(line, spatial ? "Coordinates must be integers -999..999" : "Coordinates must be integers 0.." + CoordinateMax);
                if (command == 'D')
                {
                    if (spatial && points == 0 && (x != 0 || y != 0 || z != 0))
                        return Reject(line, "First command must be D 0 0 0");
                    strokeStart[strokes] = points;
                    down = true;
                }
                else if (pointX[points - 1] == x && pointY[points - 1] == y && pointZ[points - 1] == z)
                    return Reject(line, "Consecutive points must differ");
                pointX[points] = x;
                pointY[points] = y;
                pointZ[points] = z;
                points++;
            }
            start = newline < 0 ? source.Length : newline + 1;
        }
        if (down) return Reject(line, "Missing final U");

        pointCount = points;
        strokeCount = strokes;
        return true;
    }

    private int NextSpace(string source, int begin, int end)
    {
        while (begin < end && source[begin] != ' ') begin++;
        return begin;
    }

    private int ReadCoordinate(string source, int begin, int end)
    {
        if (begin >= end) return InvalidCoordinate;
        bool negative = spatial && source[begin] == '-';
        if (negative) begin++;
        int digits = end - begin;
        if (digits < 1 || digits > 3) return InvalidCoordinate;
        if ((negative || digits > 1) && source[begin] == '0') return InvalidCoordinate;
        int value = 0;
        for (int i = begin; i < end; i++)
        {
            int digit = source[i] - '0';
            if (digit < 0 || digit > 9) return InvalidCoordinate;
            value = value * 10 + digit;
        }
        if (value > CoordinateMax) return InvalidCoordinate;
        return negative ? -value : value;
    }

    private bool Reject(int line, string reason)
    {
        error = "Line " + line + ": " + reason;
        return false;
    }
}
