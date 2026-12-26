-- Made by Meateorite. These helpers do the small jobs your program asks for.
function stop() os.exit() end
function show(v)
    if type(v) == "table" then
        local all = {}
        for i, x in ipairs(v) do all[i] = show(x) end
        return table.concat(all, ", ")
    end
    if type(v) == "boolean" then return v and "yes" or "no" end
    if type(v) == "string" then return v end
    local text = string.format("%.12g", v)
    if text:find("e") then
        if math.abs(v) >= 1 then text = string.format("%.0f", tonumber(text)) else text = string.format("%.20f", tonumber(text)):gsub("0+$", "") end
    end
    return text == "-0" and "0" or text
end
function same(a, b) return math.abs(a - b) <= 1e-9 * math.max(1, math.abs(a), math.abs(b)) end
function divide(a, b) if b == 0 then error("I can't divide by zero.", 0) end return a / b end
math.randomseed(os.time())
function random(low, high)
    low, high = math.ceil(low), math.floor(high)
    if low > high then error("the first random number has to be the smaller one.", 0) end
    return math.random(low, high)
end
function now() return os.time() end
function check(list, at)
    if at < 1 or at > #list or at % 1 ~= 0 then error("there is no item " .. show(at) .. ". The list has " .. #list .. ".", 0) end
    return at
end
function item(list, at) return list[check(list, at)] end
function place(list, at, v) list[check(list, at)] = v end
function add(list, v) list[#list + 1] = v end
function drop(list, at) table.remove(list, check(list, at)) end
function equal(a, b) if type(a) == "number" then return same(a, b) end return a == b end
function remove(list, v) for i, x in ipairs(list) do if equal(x, v) then table.remove(list, i) return end end end
function sort(list) table.sort(list) end
function contains(all, part)
    if type(all) == "string" then return all:find(part, 1, true) ~= nil end
    for _, x in ipairs(all) do if equal(x, part) then return true end end
    return false
end
function every(list)
    local copy, i = {}, 0
    for n, x in ipairs(list) do copy[n] = x end
    return function() i = i + 1 return copy[i] end
end
function times(n) local i = 0 return function() i = i + 1 if i <= n then return i end end end
function each(from, to)
    local by = from <= to and 1 or -1
    local n = from - by
    return function() n = n + by if n * by <= to * by then return n end end
end
function length(v) if type(v) == "string" then return select(2, v:gsub("[^\128-\191]", "")) end return #v end
function uppercase(t) return (t:upper()) end
function lowercase(t) return (t:lower()) end
function number(t)
    if not (t:match("^%s*%-?%d+%.?%d*%s*$") or t:match("^%s*%-?%.%d+%s*$")) then error('"' .. t .. '" isn\'t a number.', 0) end
    return tonumber(t)
end
function pieces(t, by)
    local all = {}
    if by == "" then for c in t:gmatch("[%z\1-\127\194-\244][\128-\191]*") do all[#all + 1] = c end return all end
    local from = 1
    while true do
        local a, b = t:find(by, from, true)
        all[#all + 1] = t:sub(from, a and a - 1)
        if not a then return all end
        from = b + 1
    end
end
function joined(list, by) return table.concat(list, by) end
function swapped(t, from, to) if from == "" then return t end return table.concat(pieces(t, from), to) end
function clock(s)
    local all = math.floor(math.abs(s))
    local h, m = math.floor(all / 3600), math.floor(all / 60) % 60
    return (s < 0 and all > 0 and "-" or "") .. (h > 0 and string.format("%d:%02d", h, m) or string.format("%d", m)) .. string.format(":%02d", all % 60)
end
function rounded(n) return math.floor(n + 0.5) end
function whole(n) return n < 0 and math.ceil(n) or math.floor(n) end
function root(n) if n < 0 then error("a number below zero has no root.", 0) end return math.sqrt(n) end
function remainder(a, b) if b == 0 then error("I can't divide by zero.", 0) end return a % b end
function power(a, b) return a ^ b end
function bigger(a, b) return math.max(a, b) end
function smaller(a, b) return math.min(a, b) end
function sine(d) return math.sin(math.rad(d)) end
function cosine(d) return math.cos(math.rad(d)) end
function wait(seconds) local done = os.clock() + seconds while os.clock() < done do end end
function say(t) print(t) io.stdout:flush() end
function ask(question) say(question) return io.read("*l") or "" end

