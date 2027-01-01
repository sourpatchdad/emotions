import UIKit

/// iOS keeps a picture of the app for the app switcher, and takes it right after the app has gone to the background.
/// This puts the opening screen over everything before that, and takes it away as the app comes back.
///
/// It is native, because a page drawn by React Native lies under an open sheet and can come too late for the picture. It waits for
/// the background and not for `inactive`, which is also the state under a question of iOS or Control Center.
final class AppCover: NSObject {
  @MainActor private var covers: [ObjectIdentifier: UIWindow] = [:]

  /// Over every sheet, question and keyboard.
  private static let above: CGFloat = 20_000_000

  func start() {
    // UIKit posts both on the main thread, and waits for who listens.
    let center = NotificationCenter.default
    center.addObserver(self, selector: #selector(leave(_:)), name: Notification.Name("UISceneDidEnterBackgroundNotification"), object: nil)
    center.addObserver(self, selector: #selector(comeBack(_:)), name: Notification.Name("UISceneWillEnterForegroundNotification"), object: nil)
  }

  func stop() {
    NotificationCenter.default.removeObserver(self)
  }

  @MainActor @objc private func leave(_ notification: Notification) {
    guard let scene = notification.object as? UIWindowScene, covers[ObjectIdentifier(scene)] == nil else {
      return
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
