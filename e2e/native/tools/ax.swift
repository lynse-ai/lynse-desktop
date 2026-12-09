// ax.swift — macOS Accessibility 桥接 CLI
// 只依赖系统框架(ApplicationServices),需要"辅助功能"权限。
// 用法:
//   ax app <bundle-id>              输出应用 pid(未运行输出空)
//   ax tree <pid> [maxDepth]        输出 AX 树 JSON(path 为子索引链,如 "0.3.12")
//   ax press <pid> <path> [role]    对元素执行 AXPress(或首个可用动作)
//   ax set <pid> <path> <value>     设置 AXValue(用于输入框)
//   ax attr <pid> <path> <attr>     读取属性(如 AXValue / AXFocused)
//   ax windows <pid>                输出窗口 bounds JSON

import ApplicationServices
import AppKit
import Foundation

struct AXNode: Codable {
    var path: String
    var role: String
    var title: String?
    var value: String?
    var focused: Bool
    var enabled: Bool
    var actions: [String]
    var children: [AXNode]?
}

func err(_ msg: String) -> Never {
    FileHandle.standardError.write(Data("ax: \(msg)\n".utf8))
    exit(2)
}

let axAppElement = AXUIElementCreateSystemWide()

func appElement(pid: pid_t) -> AXUIElement {
    let el = AXUIElementCreateApplication(pid)
    AXUIElementSetMessagingTimeout(el, 5.0)
    return el
}

func copyAttr(_ el: AXUIElement, _ name: String) -> CFTypeRef? {
    var value: CFTypeRef?
    let r = AXUIElementCopyAttributeValue(el, name as CFString, &value)
    guard r == .success else { return nil }
    return value
}

func childCount(_ el: AXUIElement) -> Int {
    guard let v = copyAttr(el, kAXChildrenAttribute) else { return 0 }
    guard let arr = v as? [AXUIElement] else { return 0 }
    return arr.count
}

func children(_ el: AXUIElement) -> [AXUIElement] {
    guard let v = copyAttr(el, kAXChildrenAttribute), let arr = v as? [AXUIElement] else { return [] }
    return arr
}

func stringAttr(_ el: AXUIElement, _ name: String) -> String? {
    guard let v = copyAttr(el, name) else { return nil }
    return v as? String
}

func actionNames(_ el: AXUIElement) -> [String] {
    var names: CFArray?
    guard AXUIElementCopyActionNames(el, &names) == .success, let arr = names as? [String] else { return [] }
    return arr
}

func makeNode(_ el: AXUIElement, path: String, depth: Int, maxDepth: Int) -> AXNode {
    let role = stringAttr(el, kAXRoleAttribute) ?? "?"
    let title = stringAttr(el, kAXTitleAttribute) ?? stringAttr(el, kAXDescriptionAttribute)
    let value: String?
    if let v = copyAttr(el, kAXValueAttribute) {
        if let s = v as? String { value = s }
        else if let n = v as? NSNumber { value = n.stringValue }
        else { value = nil }
    } else { value = nil }
    var focused = false
    if let f = copyAttr(el, kAXFocusedAttribute) { focused = (f as? NSNumber)?.boolValue ?? false }
    var enabled = true
    if let e = copyAttr(el, kAXEnabledAttribute) { enabled = (e as? NSNumber)?.boolValue ?? true }
    let acts = actionNames(el)

    var kids: [AXNode]? = nil
    if depth < maxDepth {
        let cs = children(el).enumerated().map { i, c in
            makeNode(c, path: path.isEmpty ? "\(i)" : "\(path).\(i)", depth: depth + 1, maxDepth: maxDepth)
        }
        kids = cs.isEmpty ? nil : cs
    }
    return AXNode(path: path, role: role, title: title, value: value, focused: focused, enabled: enabled, actions: acts, children: kids)
}

func elementAt(pid: pid_t, path: String, expectRole: String?) -> AXUIElement {
    var el = appElement(pid: pid)
    if path.isEmpty { return el }
    for part in path.split(separator: ".").reversed() {
        guard let idx = Int(part) else { err("bad path component \(part)") }
        let cs = children(el)
        guard idx >= 0 && idx < cs.count else { err("path \(path): child \(idx) out of range (have \(cs.count))") }
        el = cs[idx]
    }
    if let expect = expectRole, let role = stringAttr(el, kAXRoleAttribute), role != expect {
        err("path \(path): role mismatch (expect \(expect), got \(role)) — 树已过期,请重新 dump")
    }
    return el
}

func pidOrDie(_ s: String) -> pid_t {
    guard let p = pid_t(s), p > 0 else { err("bad pid \(s)") }
    return p
}

func jsonOut<T: Encodable>(_ v: T) {
    let enc = JSONEncoder()
    enc.outputFormatting = [.sortedKeys]
    guard let d = try? enc.encode(v) else { err("encode failed") }
    print(String(decoding: d, as: UTF8.self))
}

let args = CommandLine.arguments
guard args.count >= 2 else { err("usage: see header of ax.swift") }

// 在活动树中一次遍历完成查找+操作,避免两次调用之间树重排导致 path 过期。
// 返回第一个满足 role(必须)与 title(可选,精确)匹配的元素。
func firstMatch(pid: pid_t, role: String, title: String?, contains: String? = nil, maxDepth: Int = 25)
    -> (el: AXUIElement, path: String, title: String?, value: String?, enabled: Bool)? {
    var result: (el: AXUIElement, path: String, title: String?, value: String?, enabled: Bool)?
    func dfs(_ el: AXUIElement, _ path: String, _ depth: Int) {
        if result != nil || depth > maxDepth { return }
        let r = stringAttr(el, kAXRoleAttribute) ?? ""
        if r == role {
            let t = stringAttr(el, kAXTitleAttribute) ?? stringAttr(el, kAXDescriptionAttribute)
            let titleOk = title == nil || t == title
            let containsOk = contains == nil || (t ?? "").contains(contains!)
            if titleOk && containsOk {
                var value: String?
                if let v = copyAttr(el, kAXValueAttribute) {
                    if let s = v as? String { value = s } else if let n = v as? NSNumber { value = n.stringValue }
                }
                var enabled = true
                if let e = copyAttr(el, kAXEnabledAttribute) { enabled = (e as? NSNumber)?.boolValue ?? true }
                result = (el, path, t, value, enabled)
                return
            }
        }
        for (i, c) in children(el).enumerated() {
            dfs(c, path.isEmpty ? "\(i)" : "\(path).\(i)", depth + 1)
            if result != nil { return }
        }
    }
    dfs(appElement(pid: pid), "", 0)
    return result
}

switch args[1] {
case "app":
    guard args.count == 3 else { err("app <bundle-id>") }
    let apps = NSWorkspace.shared.runningApplications
    let hit = apps.first { $0.bundleIdentifier == args[2] }
    if let pid = hit?.processIdentifier { print(pid) } else { exit(0) }

case "tree":
    guard args.count >= 3 else { err("tree <pid> [maxDepth]") }
    let pid = pidOrDie(args[2])
    let maxDepth = args.count > 3 ? Int(args[3]) ?? 30 : 30
    let root = appElement(pid: pid)
    jsonOut(["tree": makeNode(root, path: "", depth: 0, maxDepth: maxDepth)])

case "press":
    guard args.count >= 4 else { err("press <pid> <path> [role]") }
    let pid = pidOrDie(args[2])
    let el = elementAt(pid: pid, path: args[3], expectRole: args.count > 4 ? args[4] : nil)
    let acts = actionNames(el)
    let action = acts.first { $0 == "AXPress" } ?? acts.first { ["AXPick", "AXConfirm", "AXOpen"].contains($0) }
    guard let action else { err("no pressable action at \(args[3]) (actions: \(acts))") }
    let r = AXUIElementPerformAction(el, action as CFString)
    guard r == .success else { err("press failed: \(r.rawValue)") }

case "set":
    guard args.count == 5 else { err("set <pid> <path> <value>") }
    let pid = pidOrDie(args[2])
    let el = elementAt(pid: pid, path: args[3], expectRole: nil)
    var settable: DarwinBoolean = false
    AXUIElementIsAttributeSettable(el, kAXValueAttribute as CFString, &settable)
    guard settable.boolValue else { err("AXValue not settable at \(args[3])") }
    let r = AXUIElementSetAttributeValue(el, kAXValueAttribute as CFString, args[4] as CFString)
    guard r == .success else { err("set failed: \(r.rawValue)") }

case "attr":
    guard args.count == 5 else { err("attr <pid> <path> <attr>") }
    let pid = pidOrDie(args[2])
    let el = elementAt(pid: pid, path: args[3], expectRole: nil)
    if let v = stringAttr(el, args[4]) { print(v) }
    else if let v = copyAttr(el, args[4]), let n = v as? NSNumber { print(n.stringValue) }
    else { exit(1) }

case "windows":
    guard args.count == 3 else { err("windows <pid>") }
    let pid = pidOrDie(args[2])
    let wins = children(appElement(pid: pid)).filter { (stringAttr($0, kAXRoleAttribute) ?? "") == kAXWindowRole }
    let bounds: [[String: CGFloat]] = wins.compactMap { w in
        var pointValue: CFTypeRef?
        guard AXUIElementCopyAttributeValue(w, kAXPositionAttribute as CFString, &pointValue) == .success,
              let av = pointValue else { return nil }
        var p = CGPoint.zero
        guard AXValueGetValue(av as! AXValue, .cgPoint, &p) else { return nil }
        var sizeValue: CFTypeRef?
        guard AXUIElementCopyAttributeValue(w, kAXSizeAttribute as CFString, &sizeValue) == .success,
              let sv = sizeValue else { return nil }
        var s = CGSize.zero
        guard AXValueGetValue(sv as! AXValue, .cgSize, &s) else { return nil }
        return ["x": p.x, "y": p.y, "w": s.width, "h": s.height]
    }
    jsonOut(bounds)

case "findrole":
    // findrole <pid> <role> [title] — 单次遍历查找,输出 JSON 状态
    guard args.count >= 4 else { err("findrole <pid> <role> [title]") }
    let pid = pidOrDie(args[2])
    struct FindResult: Codable {
        var found: Bool
        var path: String?
        var title: String?
        var value: String?
        var enabled: Bool?
    }
    if let m = firstMatch(pid: pid, role: args[3], title: args.count > 4 ? args[4] : nil) {
        jsonOut(FindResult(found: true, path: m.path, title: m.title ?? "", value: m.value ?? "", enabled: m.enabled))
    } else {
        jsonOut(FindResult(found: false, path: nil, title: nil, value: nil, enabled: nil))
    }

case "pressrole":
    // pressrole <pid> <role> [title] — 单次遍历查找并按压
    guard args.count >= 4 else { err("pressrole <pid> <role> [title]") }
    let pid = pidOrDie(args[2])
    guard let m = firstMatch(pid: pid, role: args[3], title: args.count > 4 ? args[4] : nil) else {
        err("未找到 \(args[3]) title=\(args.count > 4 ? args[4] : "*")")
    }
    let acts = actionNames(m.el)
    let action = acts.first { $0 == "AXPress" } ?? acts.first { ["AXPick", "AXConfirm", "AXOpen"].contains($0) }
    guard let action else { err("元素无可用按压动作 (actions: \(acts))") }
    let r = AXUIElementPerformAction(m.el, action as CFString)
    guard r == .success else { err("press 失败: \(r.rawValue)") }

case "pressnav":
    // pressnav <pid> <title> — 找到左侧导航分组(含 主页/闪记/待办/笔记/AI 助手 五个兄弟按钮)并按压指定项
    guard args.count == 4 else { err("pressnav <pid> <title>") }
    let pid = pidOrDie(args[2])
    let want = args[3]
    let navTitles = ["主页", "闪记", "待办", "笔记", "AI 助手"]
    var done = false
    func dfs(_ el: AXUIElement, _ depth: Int) {
        if done || depth > 12 { return }
        let btnKids = children(el).filter { (stringAttr($0, kAXRoleAttribute) ?? "") == "AXButton" }
        let titles = btnKids.compactMap { stringAttr($0, kAXTitleAttribute) ?? stringAttr($0, kAXDescriptionAttribute) }
        if navTitles.allContained(in: titles) {
            if let hit = btnKids.first(where: { (stringAttr($0, kAXTitleAttribute) ?? stringAttr($0, kAXDescriptionAttribute)) == want }) {
                let r = AXUIElementPerformAction(hit, "AXPress" as CFString)
                guard r == .success else { err("pressnav 失败: \(r.rawValue)") }
                done = true
                return
            }
        }
        for c in children(el) { dfs(c, depth + 1) }
    }
    dfs(appElement(pid: pid), 0)
    guard done else { err("左侧导航未找到「\(want)」") }

case "setrole":
    // setrole <pid> <role> <value> — 单次遍历查找第一个匹配元素并写 AXValue
    guard args.count == 5 else { err("setrole <pid> <role> <value>") }
    let pid = pidOrDie(args[2])
    guard let m = firstMatch(pid: pid, role: args[3], title: nil) else { err("未找到 \(args[3])") }
    var settable: DarwinBoolean = false
    AXUIElementIsAttributeSettable(m.el, kAXValueAttribute as CFString, &settable)
    guard settable.boolValue else { err("AXValue 不可写 (\(args[3]))") }
    let r = AXUIElementSetAttributeValue(m.el, kAXValueAttribute as CFString, args[4] as CFString)
    guard r == .success else { err("set 失败: \(r.rawValue)") }

default:
    err("unknown command \(args[1])")
}

extension Array where Element == String {
    func allContained(in list: [String]) -> Bool {
        allSatisfy { list.contains($0) }
    }
}
