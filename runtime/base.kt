// Made by Meateorite. These helpers do the small jobs your program asks for.
import java.math.BigDecimal
import java.math.MathContext
import kotlin.math.*
import kotlin.system.exitProcess

//SHARED
fun fail(why: String): Nothing = throw IllegalStateException(why)
fun show(v: String): String = v
fun show(v: Boolean): String = if (v) "yes" else "no"
fun show(v: Double): String = if (v == 0.0) "0" else BigDecimal(v).round(MathContext(12)).stripTrailingZeros().toPlainString()
fun show(v: List<*>): String = v.joinToString(", ") { if (it is Double) show(it) else if (it is Boolean) show(it) else it.toString() }
fun same(a: Double, b: Double): Boolean = abs(a - b) <= 1e-9 * maxOf(1.0, abs(a), abs(b))
fun equal(a: Any?, b: Any?): Boolean = if (a is Double && b is Double) same(a, b) else a == b
fun divide(a: Double, b: Double): Double = if (b == 0.0) fail("I can't divide by zero.") else a / b
fun random(low: Double, high: Double): Double = if (ceil(low) > floor(high)) fail("the first random number has to be the smaller one.") else (ceil(low).toLong()..floor(high).toLong()).random().toDouble()
fun now(): Double = System.currentTimeMillis() / 1000.0
fun check(all: List<*>, at: Double): Int = if (at < 1 || at > all.size || at != floor(at)) fail("there is no item ${show(at)}. The list has ${all.size}.") else at.toInt() - 1
fun <T> item(all: List<T>, at: Double): T = all[check(all, at)]
fun <T> place(all: MutableList<T>, at: Double, v: T) { all[check(all, at)] = v }
fun <T> add(all: MutableList<T>, v: T) { all.add(v) }
fun drop(all: MutableList<*>, at: Double) { all.removeAt(check(all, at)) }
fun <T> remove(all: MutableList<T>, v: T) { val at = all.indexOfFirst { equal(it, v) }; if (at >= 0) all.removeAt(at) }
fun <T : Comparable<T>> sort(all: MutableList<T>) { all.sort() }
fun contains(all: String, part: String): Boolean = part in all
fun <T> contains(all: List<T>, part: T): Boolean = all.any { equal(it, part) }
fun <T> every(all: List<T>): List<T> = all.toList()
fun times(n: Double): Sequence<Double> = generateSequence(1.0) { it + 1 }.takeWhile { it <= n }
fun each(from: Double, to: Double): Sequence<Double> = if (from <= to) generateSequence(from) { it + 1 }.takeWhile { it <= to } else generateSequence(from) { it - 1 }.takeWhile { it >= to }
fun length(t: String): Double = t.codePointCount(0, t.length).toDouble()
fun length(all: List<*>): Double = all.size.toDouble()
fun uppercase(t: String): String = t.uppercase()
fun lowercase(t: String): String = t.lowercase()
fun number(t: String): Double = if (Regex("\\s*-?([0-9]+\\.?[0-9]*|\\.[0-9]+)\\s*").matches(t)) t.trim().toDouble() else fail("\"$t\" isn't a number.")
fun pieces(t: String, by: String): MutableList<String> = (if (by.isEmpty()) t.codePoints().toArray().map { String(Character.toChars(it)) } else t.split(by)).toMutableList()
fun joined(all: List<String>, by: String): String = all.joinToString(by)
fun swapped(t: String, from: String, to: String): String = if (from.isEmpty()) t else t.replace(from, to)
fun clock(s: Double): String {
    val all = floor(abs(s)).toLong()
    val (h, m) = all / 3600 to all / 60 % 60
    fun two(n: Long) = n.toString().padStart(2, '0')
    return (if (s < 0 && all > 0) "-" else "") + (if (h > 0) "$h:${two(m)}" else "$m") + ":" + two(all % 60)
}
fun rounded(n: Double): Double = floor(n + 0.5)
fun whole(n: Double): Double = truncate(n)
fun root(n: Double): Double = if (n < 0) fail("a number below zero has no root.") else sqrt(n)
fun remainder(a: Double, b: Double): Double = if (b == 0.0) fail("I can't divide by zero.") else a.mod(b)
fun power(a: Double, b: Double): Double = a.pow(b)
fun bigger(a: Double, b: Double): Double = max(a, b)
fun smaller(a: Double, b: Double): Double = min(a, b)
fun sine(d: Double): Double = sin(d * PI / 180)
fun cosine(d: Double): Double = cos(d * PI / 180)
//END
fun stop(): Nothing = exitProcess(0)
fun wait(seconds: Double) { Thread.sleep((seconds * 1000).toLong()) }
fun say(t: String) { println(t) }
fun ask(question: String): String { say(question); return readLine() ?: "" }
fun get(from: String): String = java.net.URI(from).toURL().readText()

