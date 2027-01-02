import ExpoModulesCore

/// Starts with the app. JavaScript has nothing to call here.
public class PrivacyCoverModule: Module {
  private let cover = AppCover()

  public func definition() -> ModuleDefinition {
    Name("PrivacyCover")

    OnCreate {
      // Expo does not say which thread this is.
      let cover = self.cover
      DispatchQueue.main.async {
        cover.start()
      }
    }

    OnDestroy {
      self.cover.stop()
    }
  }
}
