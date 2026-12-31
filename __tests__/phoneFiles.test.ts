import { Platform, Share } from 'react-native';

const mockFile = { uri: 'file:///cache/copy.json', exists: true, write: jest.fn(), text: jest.fn(), delete: jest.fn() };
const mockFolder = { exists: true, create: jest.fn(), delete: jest.fn() };
const mockPickFile = jest.fn();
const mockPickFolder = jest.fn();
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: Object.assign(function File() { return mockFile; }, { pickFileAsync: (...args: unknown[]) => mockPickFile(...args) }),
  Directory: Object.assign(function Directory() { return mockFolder; }, { pickDirectoryAsync: () => mockPickFolder() }),
}));

import { clearCopies, pickTextFile, saveTextFile } from '../src/features/backup/files';

let share: jest.SpyInstance;
const on = (os: 'ios' | 'android') => jest.replaceProperty(Platform, 'OS', os);

beforeEach(() => {
  jest.resetAllMocks();
  share = jest.spyOn(Share, 'share');
  mockFile.text.mockResolvedValue('words');
});
afterEach(() => jest.restoreAllMocks());

it('clears a copy left behind when the app was closed with the share sheet open', () => {
  clearCopies();
  // The saved copies, and the pictures of the share page.
  expect(mockFolder.delete).toHaveBeenCalledTimes(2);
  mockFolder.delete.mockImplementation(() => {
    throw new Error('busy');
  });
  expect(clearCopies).not.toThrow();
});

describe('on iOS', () => {
  beforeEach(() => void on('ios'));

  it.each([
    [Share.sharedAction, 'shared'],
    [Share.dismissedAction, 'cancelled'],
  ] as const)('hands the file to the share sheet, then deletes it: %s', async (action, result) => {
    share.mockResolvedValue({ action });
    await expect(saveTextFile('copy.json', 'words')).resolves.toBe(result);
    expect(mockFile.write).toHaveBeenCalledWith('words');
    expect(share).toHaveBeenCalledWith({ url: mockFile.uri });
    expect(mockFile.delete).toHaveBeenCalledTimes(1);
  });

  it('deletes the file when sharing fails', async () => {
    share.mockRejectedValue(new Error('no sheet'));
    await expect(saveTextFile('copy.json', 'words')).rejects.toThrow('no sheet');
    expect(mockFile.delete).toHaveBeenCalledTimes(1);
  });

  it('reads the picked file and deletes the copy iOS made of it', async () => {
    mockPickFile.mockResolvedValue({ result: mockFile, canceled: false });
    await expect(pickTextFile()).resolves.toBe('words');
    expect(mockFile.delete).toHaveBeenCalledTimes(1);
  });
});

describe('on Android', () => {
  beforeEach(() => void on('android'));

  it('writes into the folder the person picks', async () => {
    const createFile = jest.fn(() => mockFile);
    mockPickFolder.mockResolvedValue({ createFile });
    await expect(saveTextFile('copy.json', 'words')).resolves.toBe('saved');
    expect(createFile).toHaveBeenCalledWith('copy.json', 'application/json');
    expect(mockFile.delete).not.toHaveBeenCalled();
  });

  it('leaves no half-written copy behind', async () => {
    mockPickFolder.mockResolvedValue({ createFile: () => mockFile });
    mockFile.write.mockRejectedValue(new Error('no room'));
    await expect(saveTextFile('copy.json', 'words')).rejects.toThrow('no room');
    expect(mockFile.delete).toHaveBeenCalledTimes(1);
  });

  it('knows a closed folder picker from a broken one', async () => {
    mockPickFolder.mockRejectedValue(Object.assign(new Error('closed'), { code: 'ERR_PICKER_CANCELLED' }));
    await expect(saveTextFile('copy.json', 'words')).resolves.toBe('cancelled');
    mockPickFolder.mockRejectedValue(new Error('broken'));
    await expect(saveTextFile('copy.json', 'words')).rejects.toThrow('broken');
  });

  it("never deletes the person's own file after reading it", async () => {
    mockPickFile.mockResolvedValue({ result: mockFile, canceled: false });
    await expect(pickTextFile()).resolves.toBe('words');
    expect(mockFile.delete).not.toHaveBeenCalled();
  });

  it('picks nothing when the picker is closed', async () => {
    mockPickFile.mockResolvedValue({ result: null, canceled: true });
    await expect(pickTextFile()).resolves.toBeNull();
  });
});
