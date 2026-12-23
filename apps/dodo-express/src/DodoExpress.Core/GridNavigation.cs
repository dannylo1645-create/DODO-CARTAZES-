using System;

namespace DodoExpress.Core
{
    public enum Move { Left, Right, Up, Down, PageUp, PageDown }

    /// <summary>Para onde as setas levam na grade de cards.</summary>
    public static class GridNavigation
    {
        public static int Next(int index, int count, int columns, int rowsPerPage, Move move)
        {
            if (count == 0) return -1;
            if (index < 0) return 0;
            switch (move)
            {
                case Move.Left: return Math.Max(0, index - 1);
                case Move.Right: return Math.Min(count - 1, index + 1);
                case Move.Up: return index >= columns ? index - columns : index;
                case Move.Down: return Down(index, count, columns);
                case Move.PageUp:
                    while (rowsPerPage-- > 0 && index >= columns) index -= columns;
                    return index;
                default:
                    while (rowsPerPage-- > 0) index = Down(index, count, columns);
                    return index;
            }
        }

        // Se a última linha for mais curta, desce para o último card em vez de travar.
        private static int Down(int index, int count, int columns)
        {
            if (index + columns < count) return index + columns;
            return index / columns < (count - 1) / columns ? count - 1 : index;
        }
    }
}
