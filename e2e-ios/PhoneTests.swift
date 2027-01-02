import XCTest

/// Drives the app itself in the simulator, for what no browser can show. Every word in it is made up.
final class PhoneTests: XCTestCase {
  let app = XCUIApplication()
  let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  /// scripts/native/read.swift looks for the last word in the pictures.
  let note = "Marmalade under the lighthouse"

  override func setUp() {
    continueAfterFailure = false
    app.launchArguments = ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
    app.launch()
    XCTAssert(app.buttons["Check in"].waitForExistence(timeout: 60), "The app did not open")
  }

  override func tearDown() {
    if let run = testRun, run.failureCount > 0 {
      picture("failed")
      print(app.debugDescription)
    }
  }

  // MARK: - The app switcher

  func testNothingWrittenShowsInTheAppSwitcher() {
    write(note)
    picture("shows-before")
    openSwitcher()
    picture("hides-straight-from-the-app")
    comeBackFromSwitcher()
    stillWriting(note)

    XCUIDevice.shared.press(.home)
    sleep(2)
    openSwitcher()
    picture("hides-after-leaving")
    comeBackFromSwitcher()
    stillWriting(note)
    picture("shows-after")

    app.typeText(" again")
    XCTAssertEqual(field.value as? String, note + " again", "The keyboard did not go on where it was")
  }

  func testComesBackTenTimes() {
    write(note)
    for _ in 1...10 {
      XCUIDevice.shared.press(.home)
      app.activate()
    }
    stillWriting(note)
    picture("shows-after-ten-times")
    app.typeText(".")
    XCTAssertEqual(field.value as? String, note + ".")
  }

  func testControlCenterTakesNothingAway() {
    write(note)
    let corner = springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.005))
    corner.press(forDuration: 0.05, thenDragTo: springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.6)))
    sleep(2)
    picture("control-center")
    springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.97)).tap()
    sleep(2)
    stillWriting(note)
    picture("shows-after-control-center")
  }

  func testPlaceOnAPageIsKept() {
    app.buttons["Settings"].tap()
    let close = app.buttons["Close"]
    XCTAssert(close.waitForExistence(timeout: 10))
    app.swipeUp()
    sleep(2)
    let places = { self.app.staticTexts.allElementsBoundByIndex.prefix(40).map { "\($0.label.prefix(20)) \(Int($0.frame.minY))" } }
    let before = places()
    XCUIDevice.shared.press(.home)
    sleep(1)
    app.activate()
    sleep(1)
    XCTAssertEqual(places(), before)
    picture("settings-after")
  }

  // MARK: - Writing

  func testSaveStandsOnTheKeyboard() {
    write(note)
    onTheKeyboard("Save check-in", "a new note")
    app.buttons["Save check-in"].tap()
    XCTAssert(app.staticTexts["Saved on this device."].waitForExistence(timeout: 10))

    app.buttons["Journal"].tap()
    let row = app.buttons.matching(NSPredicate(format: "label CONTAINS 'lighthouse'")).firstMatch
    XCTAssert(row.waitForExistence(timeout: 10))
    row.tap()
    app.buttons["Edit"].firstMatch.tap()
    XCTAssert(field.waitForExistence(timeout: 10))
    field.tap()
    XCTAssert(app.keyboards.firstMatch.waitForExistence(timeout: 10))
    app.typeText("x")
    XCTAssert(app.buttons["Save changes"].waitForExistence(timeout: 5))
    sleep(1)
    picture("first-letter-of-a-change")
    onTheKeyboard("Save changes", "the first letter of a change")
  }

  func testAHalfWrittenNoteIsThereAfterTheAppWasStopped() {
    write(note)
    sleep(2)
    app.terminate()
    app.launch()
    XCTAssert(app.buttons["Save check-in"].waitForExistence(timeout: 30))
    openNote()
    XCTAssertEqual(field.value as? String, note)
  }

  // MARK: - Apple's own look at accessibility

  func testAccessibility() throws {
    var found: [String] = []
    for page in ["Check in", "Journal", "Patterns", "Settings"] {
      app.buttons[page].firstMatch.tap()
      sleep(2)
      picture("page-\(page)")
      try app.performAccessibilityAudit { issue in
        found.append("\(page): \(issue.compactDescription) | \(issue.element?.label.prefix(60) ?? "-") | \(issue.element?.frame ?? .zero)")
        return true
      }
    }
    print("AUDIT \(found.count)\n" + found.map { "AUDIT " + $0 }.joined(separator: "\n"))
  }

  // MARK: - Steps

  var field: XCUIElement { app.textViews["What happened?"].firstMatch }

  func openNote() {
    let add = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Add a note' OR label BEGINSWITH 'Note'")).firstMatch
    XCTAssert(add.waitForExistence(timeout: 10), "There is no way to the note")
    add.tap()
    XCTAssert(field.waitForExistence(timeout: 10), "The note did not open")
  }

  func write(_ text: String) {
    openNote()
    field.tap()
    XCTAssert(app.keyboards.firstMatch.waitForExistence(timeout: 10), "There is no keyboard")
    app.typeText(text)
    XCTAssertEqual(field.value as? String, text)
  }

  func stillWriting(_ text: String) {
    XCTAssert(app.wait(for: .runningForeground, timeout: 10))
    sleep(1)
    XCTAssertEqual(field.value as? String, text, "The note is not as it was")
    XCTAssert(app.keyboards.firstMatch.waitForExistence(timeout: 5), "The keyboard is gone")
  }

  func openSwitcher() {
    springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.999))
      .press(forDuration: 0.05, thenDragTo: springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)), withVelocity: .slow, thenHoldForDuration: 1)
    sleep(2)
  }

  func comeBackFromSwitcher() {
    springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45)).tap()
  }

  func onTheKeyboard(_ button: String, _ when: String) {
    let gap = app.keyboards.firstMatch.frame.minY - app.buttons[button].firstMatch.frame.maxY
    print("GAP \(when): \(gap)")
    XCTAssert(gap >= 0 && gap < 30, "\(button) is \(gap) points over the keyboard: \(when)")
  }

  func picture(_ name: String) {
    let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    picture.name = name
    picture.lifetime = .keepAlways
    add(picture)
  }
}
