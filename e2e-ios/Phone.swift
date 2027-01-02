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
    // The test before this one left a draft, as a person would. Saved, it is out of the way.
    if button("Save check-in").exists {
      button("Save check-in").tap()
      sleep(3)
      app.terminate()
      app.launch()
      XCTAssert(button("Check in").waitForExistence(timeout: 60), "The app did not open")
    }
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
    // It is there once a word is picked.
    if !add.waitForExistence(timeout: 3) { pick() }
    XCTAssert(add.waitForExistence(timeout: 10), "There is no way to the note")
    add.tap()
    XCTAssert(field.waitForExistence(timeout: 10), "The note did not open")
  }

  var writing: Bool { field.value(forKey: "hasKeyboardFocus") as? Bool ?? false }

  func beginWriting() {
    // The page is still on its way up, and a tap on something that moves is lost.
    sleep(3)
    // On its first words. TouchTests tries the rest of the box.
    field.coordinate(withNormalizedOffset: CGVector(dx: 0.1, dy: 0.12)).tap()
    sleep(2)
    XCTAssert(writing, "The field cannot be written in")
    XCTAssert(app.keyboards.firstMatch.waitForExistence(timeout: 5), "There is no keyboard")
  }

  func write(_ text: String) {
    openNote()
    beginWriting()
    app.typeText(text)
    XCTAssertEqual(field.value as? String, text)
  }

  func stillWriting(_ text: String) {
    XCTAssert(app.wait(for: .runningForeground, timeout: 10))
    sleep(1)
    XCTAssertEqual(field.value as? String, text, "The note is not as it was")
    XCTAssert(writing, "The field is no longer written in")
    XCTAssert(app.keyboards.firstMatch.waitForExistence(timeout: 5), "The keyboard is gone")
  }

  func openSwitcher() {
    springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.999))
      .press(forDuration: 0.05, thenDragTo: springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)), withVelocity: .slow, thenHoldForDuration: 1)
    sleep(2)
    let open = springboard.otherElements.matching(NSPredicate(format: "identifier BEGINSWITH 'card:com.nbnstack.emotions'")).firstMatch.exists
    if !open { keep("app switcher", "There is no card of the app. The home screen says:\n" + springboard.debugDescription) }
  }

  func comeBackFromSwitcher() {
    springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45)).tap()
    XCTAssert(app.wait(for: .runningForeground, timeout: 10), "It did not come back")
    sleep(1)
  }

  func onTheKeyboard(_ button: String, _ when: String) {
    let gap = app.keyboards.firstMatch.frame.minY - self.button(button).frame.maxY
    keep("room over the keyboard, \(when)", "\(gap) points")
    XCTAssert(gap >= 0 && gap < 30, "\(button) is \(gap) points over the keyboard: \(when)")
  }

  /// From 0 for black to 1 for white, over the whole screen.
  func brightness(_ name: String) -> Double {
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

  func pages(_ how: String, _ names: [String]) {
    for (place, name) in names.enumerated() {
      XCTAssert(button(name).waitForExistence(timeout: 10), name)
      button(name).tap()
      sleep(2)
      picture("\(how)-\(place + 1)")
    }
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
