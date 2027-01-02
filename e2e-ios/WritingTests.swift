import XCTest

/// The keyboard, and what was not saved yet.
final class WritingTests: Phone {
  func testSaveStandsOnTheKeyboard() {
    write(note)
    onTheKeyboard("Save check-in", "a new note")
    button("Save check-in").tap()
    XCTAssert(app.staticTexts["Saved on this device."].waitForExistence(timeout: 10))

    button("Journal").tap()
    let row = app.buttons.matching(NSPredicate(format: "label CONTAINS 'lighthouse'")).firstMatch
    XCTAssert(row.waitForExistence(timeout: 10))
    row.tap()
    button("Edit").tap()
    XCTAssert(field.waitForExistence(timeout: 10))
    field.tap()
    XCTAssert(app.keyboards.firstMatch.waitForExistence(timeout: 10))
    app.typeText("x")
    XCTAssert(button("Save changes").waitForExistence(timeout: 5))
    sleep(1)
    picture("first-letter-of-a-change")
    onTheKeyboard("Save changes", "the first letter of a change")
  }

  func testAHalfWrittenNoteIsThereAfterTheAppWasStopped() {
    write(note)
    sleep(2)
    app.terminate()
    app.launch()
    XCTAssert(button("Save check-in").waitForExistence(timeout: 30))
    openNote()
    XCTAssertEqual(field.value as? String, note)
  }
}
