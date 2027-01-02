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
    picture("control-center")
    springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.97)).tap()
    sleep(2)
    stillWriting(note)
    picture("shows-after-control-center")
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
