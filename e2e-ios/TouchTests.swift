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

  /// An empty note is a large box. Each part of it has to begin the writing.
  func testEveryPartOfAnEmptyNote() {
    openNote()
    continueAfterFailure = true
    sleep(3)
    var said: [String] = []
    for (name, place) in [("on the words", CGVector(dx: 0.1, dy: 0.12)), ("the middle", CGVector(dx: 0.5, dy: 0.5)), ("low on the left", CGVector(dx: 0.05, dy: 0.9)), ("low on the right", CGVector(dx: 0.95, dy: 0.9)), ("high on the right", CGVector(dx: 0.9, dy: 0.1))] {
      field.coordinate(withNormalizedOffset: place).tap()
      sleep(2)
      said.append("\(name): \(writing)")
      if writing {
        // Dragging the page puts the keyboard away.
        button("Back").tap()
        sleep(2)
        openNote()
        sleep(3)
      }
    }
    field.tap()
    sleep(2)
    said.append("as XCTest taps: \(writing)")
    picture("note-parts")
    keep("touch parts", said.joined(separator: "\n"))
    XCTAssertFalse(said.contains { $0.hasSuffix("false") }, said.joined(separator: ", "))
  }

  func testWho() {
    openNote()
    let who = app.textFields.matching(NSPredicate(format: "label BEGINSWITH 'Who was'")).firstMatch
    watch(who, "who")
    XCTAssert(app.keyboards.firstMatch.exists)
  }
}
