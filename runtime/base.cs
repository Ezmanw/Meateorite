// Made by Meateorite. The Mt helpers do the small jobs your program asks for.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

static class Mt {
    static readonly CultureInfo Plain = CultureInfo.InvariantCulture;
    static readonly Random dice = new Random();
    public static Exception stop() { Environment.Exit(0); return new Exception(); }
    public static string show(string t) { return t; }
    public static string show(bool b) { return b ? "yes" : "no"; }
    public static string show(double v) {
        string text = v.ToString("G12", Plain);
        if (text.Contains("E")) {
            double tidy = double.Parse(text, Plain);
            text = Math.Abs(v) >= 1 ? new System.Numerics.BigInteger(tidy).ToString(Plain) : tidy.ToString("0.####################", Plain);
        }
        return text == "-0" ? "0" : text;
    }
    public static string show<T>(List<T> all) { return string.Join(", ", all.Select(x => (string)show((dynamic)x))); }
    public static bool same(double a, double b) { return Math.Abs(a - b) <= 1e-9 * Math.Max(1, Math.Max(Math.Abs(a), Math.Abs(b))); }
    static bool equal<T>(T a, T b) { return a is double ? same((double)(object)a, (double)(object)b) : EqualityComparer<T>.Default.Equals(a, b); }
    public static double divide(double a, double b) { if (b == 0) throw new Exception("I can't divide by zero."); return a / b; }
    public static double random(double low, double high) {
        low = Math.Ceiling(low); high = Math.Floor(high);
        if (low > high) throw new Exception("the first random number has to be the smaller one.");
        return low + Math.Floor(dice.NextDouble() * (high - low + 1));
    }
    public static double now() { return (DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalSeconds; }
    static int check<T>(List<T> all, double at) {
        if (at < 1 || at > all.Count || at != Math.Floor(at)) throw new Exception("there is no item " + show(at) + ". The list has " + all.Count + ".");
        return (int)at - 1;
    }
    public static T item<T>(List<T> all, double at) { return all[check(all, at)]; }
    public static void place<T>(List<T> all, double at, T v) { all[check(all, at)] = v; }
    public static void add<T>(List<T> all, T v) { all.Add(v); }
    public static void drop<T>(List<T> all, double at) { all.RemoveAt(check(all, at)); }
    public static void remove<T>(List<T> all, T v) { int at = all.FindIndex(x => equal(x, v)); if (at >= 0) all.RemoveAt(at); }
    public static void sort<T>(List<T> all) { if (typeof(T) == typeof(string)) ((List<string>)(object)all).Sort(string.CompareOrdinal); else all.Sort(); }
    public static bool contains(string all, string part) { return all.IndexOf(part, StringComparison.Ordinal) >= 0; }
    public static bool contains<T>(List<T> all, T part) { return all.Any(x => equal(x, part)); }
    public static List<T> every<T>(List<T> all) { return new List<T>(all); }
    public static IEnumerable<double> times(double n) { for (double i = 1; i <= n; i++) yield return i; }
    public static IEnumerable<double> each(double from, double to) {
        if (from <= to) for (double n = from; n <= to; n++) yield return n; else for (double n = from; n >= to; n--) yield return n;
    }
    static List<string> letters(string t) { var all = new List<string>(); for (int i = 0; i < t.Length; i += char.IsSurrogatePair(t, i) ? 2 : 1) all.Add(t.Substring(i, char.IsSurrogatePair(t, i) ? 2 : 1)); return all; }
    public static double length(string t) { return letters(t).Count; }
    public static double length<T>(List<T> all) { return all.Count; }
    public static string uppercase(string t) { return t.ToUpperInvariant(); }
    public static string lowercase(string t) { return t.ToLowerInvariant(); }
    public static double number(string t) {
        if (!System.Text.RegularExpressions.Regex.IsMatch(t, @"^\s*-?([0-9]+\.?[0-9]*|\.[0-9]+)\s*$")) throw new Exception("\"" + t + "\" isn't a number.");
        return double.Parse(t.Trim(), Plain);
    }
    public static List<string> pieces(string t, string by) { return by == "" ? letters(t) : t.Split(new[] { by }, StringSplitOptions.None).ToList(); }
    public static string joined(List<string> all, string by) { return string.Join(by, all); }
    public static string swapped(string t, string from, string to) { return from == "" ? t : t.Replace(from, to); }
    public static string clock(double s) {
        long all = (long)Math.Floor(Math.Abs(s)), h = all / 3600, m = all / 60 % 60;
        return (s < 0 && all > 0 ? "-" : "") + (h > 0 ? h + ":" + m.ToString("00") : m.ToString()) + ":" + (all % 60).ToString("00");
    }
    public static double rounded(double n) { return Math.Floor(n + 0.5); }
    public static double whole(double n) { return Math.Truncate(n); }
    public static double root(double n) { if (n < 0) throw new Exception("a number below zero has no root."); return Math.Sqrt(n); }
    public static double remainder(double a, double b) { if (b == 0) throw new Exception("I can't divide by zero."); return a - b * Math.Floor(a / b); }
    public static double power(double a, double b) { return Math.Pow(a, b); }
    public static double bigger(double a, double b) { return Math.Max(a, b); }
    public static double smaller(double a, double b) { return Math.Min(a, b); }
    public static double sine(double d) { return Math.Sin(d * Math.PI / 180); }
    public static double cosine(double d) { return Math.Cos(d * Math.PI / 180); }
    public static void wait(double seconds) { System.Threading.Thread.Sleep((int)(Math.Max(0, seconds) * 1000)); }
    public static void say(string t) { Console.WriteLine(t); }
    public static string ask(string question) { say(question); return Console.ReadLine() ?? ""; }
    public static string get(string from) { using (var web = new System.Net.WebClient { Encoding = System.Text.Encoding.UTF8 }) return web.DownloadString(from); }
}

