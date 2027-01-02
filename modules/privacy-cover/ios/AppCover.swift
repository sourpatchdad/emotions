import UIKit

/// Nothing a person wrote may show in the app switcher. iOS shows the app itself there for as long as it has not gone to the
/// background, and after that a picture, which it takes and keeps right then. So the opening screen comes over everything as soon
/// as the app stops being the one in use, and it is whole before the picture is taken.
///
/// iOS does not say why an app stops being in use, so Control Center, Notification Center and a question of iOS bring it too.
///
/// It is native, because a page drawn by React Native lies under an open sheet and can come too late for the picture.
final class AppCover: NSObject {
  @MainActor private var covers: [ObjectIdentifier: UIWindow] = [:]

  /// Over every sheet, question and keyboard.
  private static let above: CGFloat = 20_000_000

  @MainActor func start() {
    // UIKit posts both on the main thread, and waits for who listens.
    let center = NotificationCenter.default
    center.addObserver(self, selector: #selector(pause(_:)), name: UIScene.willDeactivateNotification, object: nil)
    center.addObserver(self, selector: #selector(leave(_:)), name: UIScene.didEnterBackgroundNotification, object: nil)
    center.addObserver(self, selector: #selector(comeBack(_:)), name: UIScene.didActivateNotification, object: nil)
  }

  func stop() {
    NotificationCenter.default.removeObserver(self)
  }

  @MainActor @objc private func pause(_ notification: Notification) {
    guard let scene = notification.object as? UIWindowScene else {
      return
    }
    let cover = self.cover(over: scene)
    cover.alpha = 0
    UIView.animate(withDuration: 0.1, animations: { cover.alpha = 1 }, completion: nil)
  }

  /// iOS takes its picture as soon as this is done, so nothing may still be fading in.
  @MainActor @objc private func leave(_ notification: Notification) {
    guard let scene = notification.object as? UIWindowScene else {
      return
    }
    let cover = self.cover(over: scene)
    cover.layer.removeAllAnimations()
    cover.alpha = 1
  }

  @MainActor private func cover(over scene: UIWindowScene) -> UIWindow {
    if let here = covers[ObjectIdentifier(scene)] {
      return here
    }
    let cover = UIWindow(windowScene: scene)
    cover.windowLevel = UIWindow.Level(rawValue: AppCover.above)
    // Light or Dark as it was chosen in Settings.
    cover.overrideUserInterfaceStyle = scene.windows.first { $0.isKeyWindow }?.overrideUserInterfaceStyle ?? .unspecified
    cover.rootViewController = openingScreen()
    // Shown without becoming the key window, so a field keeps its keyboard and its cursor.
    cover.isHidden = false
    cover.layoutIfNeeded()
    covers[ObjectIdentifier(scene)] = cover
    return cover
  }

  @MainActor @objc private func comeBack(_ notification: Notification) {
    guard let scene = notification.object as? UIWindowScene, let cover = covers.removeValue(forKey: ObjectIdentifier(scene)) else {
      return
    }
    // Nothing waits for it: touches go to the app from the first moment.
    cover.isUserInteractionEnabled = false
    UIView.animate(withDuration: 0.2, animations: { cover.alpha = 0 }, completion: { _ in cover.isHidden = true })
  }

  /// The same paper and picture the app opens with. Without it, plain paper.
  @MainActor private func openingScreen() -> UIViewController {
    if Bundle.main.path(forResource: "SplashScreen", ofType: "storyboardc") != nil,
      let screen = UIStoryboard(name: "SplashScreen", bundle: nil).instantiateInitialViewController() {
      return screen
    }
    let plain = UIViewController()
    plain.view.backgroundColor = UIColor(named: "SplashScreenBackground") ?? .systemBackground
    return plain
  }
}
