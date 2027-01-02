import XCTest

/// On a phone that is dark. The workflow sets that before, because a test that sets it changes nothing in the simulator.
final class DarkTests: Phone {
  func testEveryPageInTheDark() {
    let phone = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
    phone.launch()
    sleep(3)
    XCTAssertLessThan(brightness("dark-phone"), 0.4, "The phone itself is not dark, so this says nothing about the app")
    app.activate()
    sleep(2)
    XCTAssertLessThan(brightness("dark-start"), 0.5, "It is light on a dark phone")
    pages("dark", ["Check in", "Journal", "Patterns", "Settings"])
  }
}
