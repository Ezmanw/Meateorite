// Made by Meateorite. These helpers do the small jobs your program asks for.
// To build it: g++ -std=c++17 program.cpp -o program
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <memory>
#include <random>
#include <stdexcept>
#include <string>
#include <thread>
#include <type_traits>
#include <vector>

namespace mt {
using std::string;
template <class T> using List = std::shared_ptr<std::vector<T>>;
template <class T> List<T> list(std::initializer_list<T> items) { return std::make_shared<std::vector<T>>(items); }
[[noreturn]] inline void fail(const string& why) { throw std::runtime_error(why); }
[[noreturn]] inline void stop() { std::cout.flush(); std::exit(0); }
inline string show(const string& t) { return t; }
inline string show(bool b) { return b ? "yes" : "no"; }
inline string show(double v) {
    char text[400];
    std::snprintf(text, sizeof text, "%.12g", v);
    string s = text;
    if (s.find('e') != string::npos) {
        std::snprintf(text, sizeof text, std::fabs(v) >= 1 ? "%.0f" : "%.20f", std::stod(s));
        s = text;
        if (std::fabs(v) < 1) s.erase(s.find_last_not_of('0') + 1);
    }
    return s == "-0" ? "0" : s;
}
template <class T> string show(const List<T>& l) {
    string out;
    for (size_t i = 0; i < l->size(); i++) out += (i ? ", " : "") + show(T((*l)[i]));
    return out;
}
inline bool same(double a, double b) { return std::fabs(a - b) <= 1e-9 * std::max({1.0, std::fabs(a), std::fabs(b)}); }
template <class T> bool equal(const T& a, const T& b) { if constexpr (std::is_same_v<T, double>) return same(a, b); else return a == b; }
inline double divide(double a, double b) { if (b == 0) fail("I can't divide by zero."); return a / b; }
inline double random(double low, double high) {
    static std::mt19937 dice{std::random_device{}()};
    if (std::ceil(low) > std::floor(high)) fail("the first random number has to be the smaller one.");
    return (double)std::uniform_int_distribution<long long>((long long)std::ceil(low), (long long)std::floor(high))(dice);
}
inline double now() { return std::chrono::duration<double>(std::chrono::system_clock::now().time_since_epoch()).count(); }
template <class T> size_t check(const List<T>& l, double at) {
    if (at < 1 || at > l->size() || at != std::floor(at)) fail("there is no item " + show(at) + ". The list has " + show((double)l->size()) + ".");
    return (size_t)at - 1;
}
template <class T> T item(const List<T>& l, double at) { return (*l)[check(l, at)]; }
template <class T, class V> void place(const List<T>& l, double at, V v) { (*l)[check(l, at)] = v; }
template <class T, class V> void add(const List<T>& l, V v) { l->push_back(v); }
template <class T> void drop(const List<T>& l, double at) { l->erase(l->begin() + check(l, at)); }
template <class T, class V> void remove(const List<T>& l, V v) {
    for (auto i = l->begin(); i != l->end(); ++i) if (equal<T>(T(*i), T(v))) { l->erase(i); return; }
}
template <class T> void sort(const List<T>& l) { std::sort(l->begin(), l->end()); }
inline bool contains(const string& all, const string& part) { return all.find(part) != string::npos; }
template <class T, class V> bool contains(const List<T>& l, V v) { for (const auto& x : *l) if (equal<T>(T(x), T(v))) return true; return false; }
template <class T> std::vector<T> every(const List<T>& l) { return *l; }
// Counts one number at a time, so big counts don't fill the memory.
struct Counting {
    double from, to, by;
    struct Step {
        double n, to, by;
        double operator*() const { return n; }
        void operator++() { n += by; }
        bool operator!=(const Step&) const { return n * by <= to * by; }
    };
    Step begin() const { return {from, to, by}; }
    Step end() const { return {from, to, by}; }
};
inline Counting times(double n) { return {1, n, 1}; }
inline Counting each(double from, double to) { return {from, to, from <= to ? 1.0 : -1.0}; }
inline double length(const string& t) { return (double)std::count_if(t.begin(), t.end(), [](char c) { return ((unsigned char)c & 0xC0) != 0x80; }); }
template <class T> double length(const List<T>& l) { return (double)l->size(); }
inline string uppercase(string t) { for (auto& c : t) if (c >= 'a' && c <= 'z') c -= 32; return t; }
inline string lowercase(string t) { for (auto& c : t) if (c >= 'A' && c <= 'Z') c += 32; return t; }
inline double number(const string& t) {
    size_t a = t.find_first_not_of(" \t"), b = t.find_last_not_of(" \t"), digits = 0, dots = 0;
    if (a != string::npos) for (size_t i = a + (t[a] == '-'); i <= b; i++) { if (t[i] >= '0' && t[i] <= '9') digits++; else if (t[i] == '.') dots++; else { digits = 0; break; } }
    if (!digits || dots > 1) fail("\"" + t + "\" isn't a number.");
    return std::stod(t);
}
inline List<string> pieces(const string& t, const string& by) {
    auto all = list<string>({});
    if (by.empty()) { for (char c : t) if (((unsigned char)c & 0xC0) == 0x80 && !all->empty()) all->back() += c; else all->push_back(string(1, c)); return all; }
    size_t from = 0, at;
    while ((at = t.find(by, from)) != string::npos) { all->push_back(t.substr(from, at - from)); from = at + by.size(); }
    all->push_back(t.substr(from));
    return all;
}
inline string joined(const List<string>& l, const string& by) { string out; for (size_t i = 0; i < l->size(); i++) out += (i ? by : "") + (*l)[i]; return out; }
inline string swapped(const string& t, const string& from, const string& to) { return from.empty() ? t : joined(pieces(t, from), to); }
inline string clock(double s) {
    long long all = (long long)std::floor(std::fabs(s)), h = all / 3600, m = all / 60 % 60;
    char text[60];
    if (h) std::snprintf(text, sizeof text, "%lld:%02lld:%02lld", h, m, all % 60); else std::snprintf(text, sizeof text, "%lld:%02lld", m, all % 60);
    return (s < 0 && all ? "-" : "") + string(text);
}
inline double rounded(double n) { return std::floor(n + 0.5); }
inline double whole(double n) { return std::trunc(n); }
inline double root(double n) { if (n < 0) fail("a number below zero has no root."); return std::sqrt(n); }
inline double remainder(double a, double b) { if (b == 0) fail("I can't divide by zero."); double r = std::fmod(a, b); return r != 0 && (r < 0) != (b < 0) ? r + b : r; }
inline double power(double a, double b) { return std::pow(a, b); }
inline double bigger(double a, double b) { return std::max(a, b); }
inline double smaller(double a, double b) { return std::min(a, b); }
inline double sine(double d) { return std::sin(d * std::acos(-1.0) / 180); }
inline double cosine(double d) { return std::cos(d * std::acos(-1.0) / 180); }
inline void wait(double seconds) { std::this_thread::sleep_for(std::chrono::duration<double>(seconds)); }
inline void say(const string& t) { std::cout << t << std::endl; }
inline string ask(const string& question) { say(question); string line; std::getline(std::cin, line); return line; }
}  // namespace mt

