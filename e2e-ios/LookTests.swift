import XCTest

/// Apple's own look at accessibility, and pictures of every page in other settings of the phone.
final class LookTests: Phone {
  func testAccessibility() throws {
    var found: [String] = []
    var looked: [String] = []
    var kinds: [String: XCUIAccessibilityAuditType] = ["contrast": .contrast, "size to touch": .hitRegion, "has a name": .sufficientElementDescription, "larger letters": .dynamicType]
    kinds["cut off"] = .textClipped
    kinds["what it is"] = .trait
    for page in ["Check in", "Journal", "Patterns", "Settings"] {
      button(page).tap()
      sleep(2)
      picture("page-\(page)")
      for (kind, type) in kinds.sorted(by: { $0.key < $1.key }) {
        let before = found.count
        // One kind that cannot be looked at does not hide the others.
        do {
          try app.performAccessibilityAudit(for: type) { issue in
            found.append("\(page), \(kind): \(issue.compactDescription) | \(issue.element?.label.prefix(60) ?? "-") | \(issue.element?.frame ?? .zero)")
            return true
          }
          looked.append("\(page), \(kind): \(found.count - before)")
        } catch {
          looked.append("\(page), \(kind): not looked at, \(error.localizedDescription)")
        }
      }
    }
    keep("accessibility", "\(found.count) remarks\n" + (looked + found).joined(separator: "\n"))
  }

  func testEveryPageInTheDark() {
    XCUIDevice.shared.appearance = .dark
    defer { XCUIDevice.shared.appearance = .light }
    pages("dark", ["Check in", "Journal", "Patterns", "Settings"])
  }

  func testEveryPageInTheLargestLetters() {
    start(["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL"], first: "Check in")
    pages("largest", ["Check in", "Journal", "Patterns", "Settings"])
  }

  func testEveryPageInSpanish() {
    start(["-AppleLanguages", "(es)", "-AppleLocale", "es_US"], first: "Registrar")
    pages("spanish", ["Registrar", "Diario", "Patrones", "Configuración"])
  }

  private func start(_ settings: [String], first: String) {
    app.terminate()
    app.launchArguments = settings.first == "-AppleLanguages" ? settings : app.launchArguments + settings
    app.launch()
    XCTAssert(button(first).waitForExistence(timeout: 60), "The app did not open")
  }

  private func pages(_ how: String, _ names: [String]) {
    for (place, name) in names.enumerated() {
      XCTAssert(button(name).waitForExistence(timeout: 10), name)
      button(name).tap()
      sleep(2)
      picture("\(how)-\(place + 1)")
    }
  }
}
