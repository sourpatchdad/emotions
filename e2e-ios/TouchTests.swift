import XCTest

/// What a finger reaches on a page that slid up.
final class TouchTests: Phone {
  private func watch(_ what: XCUIElement, _ name: String, at place: CGVector = CGVector(dx: 0.5, dy: 0.5)) {
    continueAfterFailure = true
    sleep(3)
    picture("\(name)-0")
    what.coordinate(withNormalizedOffset: place).tap()
    for moment in 1...4 {
      picture("\(name)-\(moment)")
      usleep(600_000)
    }
    let has = what.exists ? what.value(forKey: "hasKeyboardFocus") as? Bool ?? false : false
    keep("touch \(name)", "focus \(has), hittable \(what.exists && what.isHittable), keyboard \(app.keyboards.count)")
  }

  func testNote() {
    openNote()
    watch(field, "note", at: CGVector(dx: 0.1, dy: 0.12))
    XCTAssert(writing)
  }

  func testWho() {
    openNote()
    let who = app.textFields.matching(NSPredicate(format: "label BEGINSWITH 'Who was'")).firstMatch
    watch(who, "who")
    XCTAssert(app.keyboards.firstMatch.exists)
  }

  func testDay() {
    openNote()
    let day = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Day:'")).firstMatch
    watch(day, "day")
  }

  func testSearch() {
    button("I'm not sure").tap()
    watch(app.textFields.firstMatch, "search")
    XCTAssert(app.keyboards.firstMatch.exists)
  }
}
