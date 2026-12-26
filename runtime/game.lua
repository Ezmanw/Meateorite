-- Made by Meateorite. The part that makes games move, using LÖVE (love2d.org).
game = {mouse = {x = 0, y = 0}}
do
    local TICK = 1 / 60
    local WAYS = {left = {-1, 0}, right = {1, 0}, up = {0, -1}, down = {0, 1}}
    local ANGLES = {right = 0, down = 90, left = 180, up = 270}
    local COLOURS = {red = {1, 0, 0}, orange = {1, .65, 0}, yellow = {1, 1, 0}, green = {0, .5, 0}, blue = {0, 0, 1}, purple = {.5, 0, .5}, pink = {1, .75, .8},
        white = {1, 1, 1}, black = {0, 0, 0}, grey = {.5, .5, .5}, brown = {.65, .16, .16}}
    local KEYS = {["return"] = "enter", kpenter = "enter"}
    local all, groups, rules, labels, held, hit = {}, {}, {}, {}, {}, {}
    local pictures, sounds, fonts = {}, {}, {}
    local width, height, colour, message, song = 0, 0, "white", "", nil
    local passed, waiting = 0, 0

    local function look(thing) if not thing then error("that isn't on the screen yet. Create it first.", 0) end return thing end
    local function size(n) if n < 1 or n > 4000 then error("sizes have to be from 1 to 4000.", 0) end return n end
    local function overlap(a, b) return math.abs(a.x - b.x) < (a.w + b.w) / 2 and math.abs(a.y - b.y) < (a.h + b.h) / 2 end
    local function fit(t)
        if not t.kept then return end
        t.x = math.max(t.w / 2, math.min(width - t.w / 2, t.x))
        local y = math.max(t.h / 2, math.min(height - t.h / 2, t.y))
        if y ~= t.y then t.y = y t.fall = 0 end
    end
    local function settle(t, spot)
        if spot.random then
            t.x = t.w / 2 + math.random() * math.max(0, width - t.w)
            t.y = t.h / 2 + math.random() * math.max(0, height - t.h)
        else t.x = spot.x t.y = spot.y end
        fit(t)
    end
    local function go(t, way, target, far)
        look(t)
        if way == "towards" then
            look(target)
            local dx, dy = target.x - t.x, target.y - t.y
            local away = math.sqrt(dx * dx + dy * dy)
            if away <= far then t.x = target.x t.y = target.y else t.x = t.x + dx / away * far t.y = t.y + dy / away * far end
        else
            local dx, dy
            if way == "forward" then dx, dy = math.cos(math.rad(t.angle)), math.sin(math.rad(t.angle)) else dx, dy = WAYS[way][1], WAYS[way][2] end
            t.x = t.x + dx * far
            t.y = t.y + dy * far
        end
        fit(t)
    end
    local function members(name)
        local found = {}
        for _, t in ipairs(groups[name] or {}) do if not t.gone then found[#found + 1] = t end end
        return found
    end
    local function fall(t)
        local before = t.y + t.h / 2
        t.fall = t.fall + t.gravity * TICK
        t.y = t.y + t.fall * TICK
        t.landed = false
        for _, on in ipairs(t.floors) do
            local tops = {}
            if on == "edge" then tops[1] = height
            else
                for _, f in ipairs(type(on) == "string" and members(on) or {on}) do
                    if not f.gone and f ~= t and math.abs(f.x - t.x) < (f.w + t.w) / 2 then tops[#tops + 1] = f.y - f.h / 2 end
                end
            end
            for _, top in ipairs(tops) do
                if t.fall >= 0 and before <= top + 1 and t.y + t.h / 2 >= top then t.y = top - t.h / 2 t.fall = 0 t.landed = true end
            end
        end
        fit(t)
    end

    game.look = look
    function game.window(title, w, h, c) width, height, colour = w, h, c end
    function game.at(x, y) return {x = x, y = y} end
    function game.anywhere() return {random = true} end
    function game.where(t) return {x = look(t).x, y = t.y} end
    function game.thing(name, picture, c, shape, spot, w, h, group)
        local t = {name = name, picture = picture, colour = c, shape = shape, w = size(w), h = size(h), x = 0, y = 0, angle = 0, fall = 0, gravity = 0, floors = {}, landed = false, kept = false, gone = false}
        settle(t, spot)
        all[#all + 1] = t
        if group then groups[group] = groups[group] or {} table.insert(groups[group], t) end
        return t
    end
    function game.group(name) return every(members(name)) end
    function game.count(name) return #members(name) end
    function game.remove(t) look(t).gone = true end
    function game.move(t, way, target, speed) go(t, way, target, speed * TICK) end
    game.moveBy = go
    function game.moveTo(t, spot) look(t) settle(t, spot) end
    function game.put(t, field, v) look(t)[field] = v fit(t) end
    function game.point(t, way) look(t).angle = ANGLES[way] end
    function game.pointAt(t, target) look(t).angle = math.deg((math.atan2 or math.atan)(look(target).y - t.y, target.x - t.x)) end
    function game.turnBy(t, way, by) look(t).angle = t.angle + (way == "right" and by or -by) end
    function game.turn(t, way, speed) game.turnBy(t, way, speed * TICK) end
    function game.keep(t) look(t).kept = true fit(t) end
    function game.resize(t, w, h) look(t).w = size(w) t.h = size(h) fit(t) end
    function game.drop(t, gravity) look(t).gravity = gravity end
    function game.jump(t, speed) look(t).fall = -speed t.landed = false end
    function game.land(t, on) table.insert(look(t).floors, on) end
    function game.show(text, at, big, c) labels[#labels + 1] = {text = text, at = at, big = big, c = c} end
    local function load(file, kind)
        sounds[file] = sounds[file] or love.audio.newSource(file, kind)
        return sounds[file]
    end
    function game.sound(file) local s = load(file, "static"):clone() s:play() end
    function game.music(file, again) if song then song:stop() end song = load(file, "stream") song:setLooping(again) song:play() end
    function game.stopMusic() if song then song:stop() song = nil end end
    function game.pressed(key) return held[key] or hit[key] or false end
    function game.tapped(key) return hit[key] or false end
    function game.tappedOn(t) return (hit.mouse and t and not t.gone and overlap(t, {x = game.mouse.x, y = game.mouse.y, w = 0, h = 0})) or false end
    function game.touches(a, b) return (a and b and not a.gone and not b.gone and overlap(a, b)) or false end
    local function touching(a, group)
        local found = {}
        for _, b in ipairs(members(group)) do if b ~= a and game.touches(a, b) then found[#found + 1] = b end end
        return found
    end
    function game.touchingAny(a, group) return every(touching(a, group)) end
    function game.touchesEdge(t) return (t and not t.gone and (t.x - t.w / 2 <= 0 or t.y - t.h / 2 <= 0 or t.x + t.w / 2 >= width or t.y + t.h / 2 >= height)) or false end
    function game.landed(t) return (t and t.landed) or false end

    function game.always(action) rules[#rules + 1] = action end
    function game.every(seconds, action)
        local gone = 0
        rules[#rules + 1] = function()
            local gap = seconds()
            if gap <= 0 then error("the number of seconds has to be more than 0.", 0) end
            gone = gone + TICK
            if gone + 1e-9 >= gap then gone = 0 action() end
        end
    end
    function game.during(check, yes, no) rules[#rules + 1] = function() if check() then yes() else no() end end end
    function game.when(check, yes, no)
        local was
        rules[#rules + 1] = function()
            local is = check()
            if is ~= was then was = is if is then yes() else no() end end
        end
    end
    function game.whenTouching(thing, group, action)
        local before = {}
        rules[#rules + 1] = function()
            local now, fresh = {}, {}
            for _, t in ipairs(touching(thing(), group)) do
                now[t] = true
                if not before[t] then fresh[#fresh + 1] = t end
            end
            before = now
            for _, t in ipairs(fresh) do if not t.gone then action(t) end end
        end
    end

    function game.tick()
        for _, rule in ipairs(rules) do rule() end
        for _, t in ipairs(all) do if not t.gone and t.gravity ~= 0 then fall(t) end end
        hit = {}
        for i = #all, 1, -1 do if all[i].gone then table.remove(all, i) end end
        for name in pairs(groups) do groups[name] = members(name) end
    end
    function game.press(key) if not held[key] then hit[key] = true end held[key] = true end
    function game.release(key) held[key] = nil end
    function game.things() return all end

    function say(t) message = t print(t) end
    function stop() love.event.quit() error({quit = true}, 0) end

    function love.update(dt)
        waiting = math.min(waiting + dt, 0.25)
        while waiting >= TICK do
            waiting = waiting - TICK
            local fine, problem = pcall(game.tick)
            if not fine then
                if type(problem) == "table" and problem.quit then return end
                error(problem, 0)
            end
        end
    end
    function love.keypressed(key) game.press(KEYS[key] or key) end
    function love.keyreleased(key) game.release(KEYS[key] or key) end
    function love.mousemoved(x, y) game.mouse.x, game.mouse.y = x, y end
    function love.mousepressed(x, y) game.mouse.x, game.mouse.y = x, y game.press("mouse") end
    function love.mousereleased() game.release("mouse") end
    function love.draw()
        local g = love.graphics
        g.clear(COLOURS[colour])
        for _, t in ipairs(all) do
            g.push()
            g.translate(t.x, t.y)
            g.rotate(math.rad(t.angle))
            if t.picture then
                pictures[t.picture] = pictures[t.picture] or g.newImage(t.picture)
                local p = pictures[t.picture]
                g.setColor(1, 1, 1)
                g.draw(p, -t.w / 2, -t.h / 2, 0, t.w / p:getWidth(), t.h / p:getHeight())
            else
                g.setColor(COLOURS[t.colour])
                if t.shape == "circle" then g.ellipse("fill", 0, 0, t.w / 2, t.h / 2) else g.rectangle("fill", -t.w / 2, -t.h / 2, t.w, t.h) end
            end
            g.pop()
        end
        local function write(text, x, y, big, c)
            fonts[big] = fonts[big] or g.newFont(big)
            g.setFont(fonts[big])
            g.setColor(COLOURS[c])
            g.print(text, x, y)
        end
        for _, l in ipairs(labels) do local at = l.at() write(l.text(), at.x, at.y, l.big(), l.c) end
        if message ~= "" then write(message, 12, height - 30, 18, colour == "black" and "white" or "black") end
    end
end

