import XCTest

/// What every test here does with the app. It runs in the simulator, for what no browser can show. Every word is made up.
class Phone: XCTestCase {
  let app = XCUIApplication()
  let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  /// scripts/native/read.swift looks for the last word in the pictures.
  let note = "Marmalade under the lighthouse"

  override func setUp() {
    continueAfterFailure = false
    app.launchArguments = ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
    app.launch()
    XCTAssert(button("Check in").waitForExistence(timeout: 60), "The app did not open")
  }

  override func tearDown() {
    if let run = testRun, run.failureCount > 0 {
      picture("failed")
      keep("screen", app.debugDescription)
    }
  }

  // MARK: - Steps

  /// A tab is called "Journal, tab, 2 of 3" on an iPhone. The page under an open one can have a button of the same name.
  func button(_ name: String) -> XCUIElement {
    let all = app.buttons.matching(NSPredicate(format: "label == %@ OR label BEGINSWITH %@", name, name + ", tab,"))
    return all.allElementsBoundByIndex.last { $0.isHittable } ?? all.firstMatch
  }

  var field: XCUIElement { app.textViews.matching(NSPredicate(format: "label BEGINSWITH 'What happened?'")).firstMatch }

  /// Two taps over the middle of the wheel: one on each ring.
  func pick() {
    let wheel = app.descendants(matching: .any).matching(NSPredicate(format: "label == 'Feelings wheel'")).firstMatch
    XCTAssert(wheel.waitForExistence(timeout: 10), "There is no wheel")
    for place in [0.33, 0.12] {
      wheel.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: place)).tap()
      sleep(2)
    }
  }

  func openNote() {
    let add = app.buttons.matching(NSPredicate(format: "label == 'Add a note' OR label == 'Edit note'")).firstMatch
    // It is there once a word is picked. A test before this one may have left a draft with one.
    if !add.waitForExistence(timeout: 3) { pick() }
    XCTAssert(add.waitForExistence(timeout: 10), "There is no way to the note")
    add.tap()
    XCTAssert(field.waitForExistence(timeout: 10), "The note did not open")
  }

  func write(_ text: String) {
    openNote()
    field.tap()
    XCTAssert(app.keyboards.firstMatch.waitForExistence(timeout: 10), "There is no keyboard")
    // The test before this one may have left a note, as a person would.
    if (field.value as? String)?.isEmpty == false { app.typeKey("a", modifierFlags: .command) }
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
    let gap = app.keyboards.firstMatch.frame.minY - self.button(button).frame.maxY
    keep("room over the keyboard, \(when)", "\(gap) points")
    XCTAssert(gap >= 0 && gap < 30, "\(button) is \(gap) points over the keyboard: \(when)")
  }

  /// What is on the screen, by name, without the clock and other things that change by themselves.
  func names() -> [String] {
    (app.buttons.allElementsBoundByIndex + app.staticTexts.allElementsBoundByIndex).prefix(60).map { "\($0.label)\($0.isSelected ? ", chosen" : "")" }
  }

  /// The workflow prints these.
  func keep(_ name: String, _ text: String) {
    let words = XCTAttachment(string: text)
    words.name = name.replacingOccurrences(of: ",", with: "")
    words.lifetime = .keepAlways
    add(words)
  }

  func picture(_ name: String) {
    let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    picture.name = name
    picture.lifetime = .keepAlways
    add(picture)
  }
}
