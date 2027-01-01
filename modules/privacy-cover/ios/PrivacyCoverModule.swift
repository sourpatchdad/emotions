import ExpoModulesCore

/// Starts with the app. JavaScript has nothing to call here.
public class PrivacyCoverModule: Module {
  private let cover = AppCover()

  public func definition() -> ModuleDefinition {
    Name("PrivacyCover")

    OnCreate {
      self.cover.start()
    }

    OnDestroy {
      self.cover.stop()
    }
  }
}
