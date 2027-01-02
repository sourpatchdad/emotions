# Adds the tests in e2e-ios to the Xcode project that Expo just made. The project is made again each time and is never committed.
#
#   ruby scripts/native/prepare.rb        from the root, after "pod install"
require 'xcodeproj'

path = Dir['ios/*.xcodeproj'].first or abort 'There is no Xcode project. Run "npx expo prebuild --platform ios" first.'
project = Xcodeproj::Project.open(path)
app = project.targets.find { |t| t.product_type == 'com.apple.product-type.application' }

tests = project.new_target(:ui_test_bundle, 'PhoneTests', :ios, '17.0')
tests.add_dependency(app)
group = project.main_group.new_group('PhoneTests', '../e2e-ios')
Dir['e2e-ios/*.swift'].sort.each { |file| tests.add_file_references([group.new_file(File.basename(file))]) }
tests.build_configurations.each do |configuration|
  configuration.build_settings.merge!(
    'PRODUCT_BUNDLE_IDENTIFIER' => 'com.nbnstack.emotions.phonetests', 'PRODUCT_NAME' => '$(TARGET_NAME)', 'TEST_TARGET_NAME' => app.name,
    'GENERATE_INFOPLIST_FILE' => 'YES', 'SWIFT_VERSION' => '5.0', 'TARGETED_DEVICE_FAMILY' => '1,2', 'CODE_SIGNING_ALLOWED' => 'NO',
  )
end
project.save

scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(app)
scheme.add_test_target(tests)
scheme.test_action.build_configuration = 'Release'
scheme.save_as(path, 'PhoneTests')
puts "PhoneTests tests #{app.name}"
