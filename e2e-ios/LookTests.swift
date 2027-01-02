import XCTest

/// Apple's own look at accessibility.
final class LookTests: Phone {
  func testAccessibility() throws {
    var found: [String] = []
    for page in ["Check in", "Journal", "Patterns", "Settings"] {
      button(page).tap()
      sleep(2)
      picture("page-\(page)")
      try app.performAccessibilityAudit { issue in
        found.append("\(page): \(issue.compactDescription) | \(issue.element?.label.prefix(60) ?? "-") | \(issue.element?.frame ?? .zero)")
        return true
      }
    }
    print("AUDIT \(found.count)\n" + found.map { "AUDIT " + $0 }.joined(separator: "\n"))
  }
}
