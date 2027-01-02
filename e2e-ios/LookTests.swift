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
    start([], first: "Check in")
    sleep(1)
    XCTAssertLessThan(brightness("dark-start"), 0.5, "It opened light on a dark phone")
    pages("dark", ["Check in", "Journal", "Patterns", "Settings"])
  }

  func testThePhoneTurnsDarkWhileTheAppIsOpen() {
    defer { XCUIDevice.shared.appearance = .light }
    XCTAssertGreaterThan(brightness("turns-before"), 0.5)
    XCUIDevice.shared.appearance = .dark
    sleep(3)
    let open = brightness("turns-open")
    XCUIDevice.shared.press(.home)
    sleep(2)
    picture("turns-home")
    app.activate()
    sleep(2)
    let back = brightness("turns-back")
    keep("turning dark", "while open \(open), after going Home and back \(back)")
    XCTAssertLessThan(back, 0.5, "Still light after coming back to it")
    XCTAssertLessThan(open, 0.5, "Still light while open")
  }

  func testDarkChosenOnALightPhone() {
    button("Settings").tap()
    XCTAssert(button("Dark").waitForExistence(timeout: 10))
    button("Dark").tap()
    sleep(2)
    XCTAssertLessThan(brightness("chosen-dark"), 0.5)
    // The language has an "Automatic" too, further down.
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Automatic'")).firstMatch.tap()
    sleep(2)
    XCTAssertGreaterThan(brightness("chosen-automatic"), 0.5, "It did not go back to what the phone has")
  }

  /// From 0 for black to 1 for white, over the whole screen.
  private func brightness(_ name: String) -> Double {
    picture(name)
    var dot: [UInt8] = [0, 0, 0, 0]
    guard let image = XCUIScreen.main.screenshot().image.cgImage,
      let small = CGContext(data: &dot, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
    else {
      XCTFail("There is no picture")
      return -1
    }
    small.interpolationQuality = .medium
    small.draw(image, in: CGRect(x: 0, y: 0, width: 1, height: 1))
    return Double(Int(dot[0]) + Int(dot[1]) + Int(dot[2])) / 765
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
