import XCTest

/// Leaving the app and coming back. scripts/native/read.swift reads the pictures of it.
final class LeavingTests: Phone {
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
    // The cover is under it, because iOS does not say why the app stopped being the one in use.
    picture("hides-under-control-center")
    springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.97)).tap()
    sleep(2)
    stillWriting(note)
    picture("shows-after-control-center")
  }

  func testTheCursorStaysInTheMiddleOfANote() {
    write(note)
    field.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.02)).tap()
    app.typeText("A")
    let first = field.value as? String ?? ""
    XCTAssertEqual(first.count, note.count + 1)
    openSwitcher()
    comeBackFromSwitcher()
    stillWriting(first)
    app.typeText("B")
    XCTAssert((field.value as? String ?? "").contains("AB"), "The cursor moved: \(field.value ?? "")")
  }

  func testPickedWordsStay() {
    let before = names()
    // On the inner ring, over the middle of the wheel.
    let wheel = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] 'wheel'")).firstMatch
    XCTAssert(wheel.waitForExistence(timeout: 10), "There is no wheel")
    for place in [0.33, 0.12] {
      wheel.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: place)).tap()
      sleep(2)
    }
    let picked = names()
    picture("picked")
    XCTAssertNotEqual(picked, before, "Nothing was picked")
    openSwitcher()
    comeBackFromSwitcher()
    sleep(1)
    XCTAssertEqual(names(), picked)
    XCUIDevice.shared.press(.home)
    sleep(1)
    app.activate()
    sleep(1)
    XCTAssertEqual(names(), picked)
    picture("picked-after")
  }

  func testPlaceOnAPageIsKept() {
    button("Settings").tap()
    let close = button("Close")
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
}
