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

  func testDarkChosenOnALightPhone() {
    button("Settings").tap()
    // A choice is a radio button, which iOS has no type for.
    let dark = app.descendants(matching: .any).matching(NSPredicate(format: "label == 'Dark'")).firstMatch
    XCTAssert(dark.waitForExistence(timeout: 10))
    dark.tap()
    sleep(2)
    XCTAssertLessThan(brightness("chosen-dark"), 0.5)
    // The language has an "Automatic" too, further down.
    app.descendants(matching: .any).matching(NSPredicate(format: "label == 'Automatic'")).firstMatch.tap()
    sleep(2)
    XCTAssertGreaterThan(brightness("chosen-automatic"), 0.5, "It did not go back to what the phone has")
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
}
