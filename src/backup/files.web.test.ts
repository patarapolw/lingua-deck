import { downloadFile, readPickedFile } from './files.web';

const asset = { uri: 'blob:x', name: 'backup.json', lastModified: 0 };

it('reads a picked file from the browser File', async () => {
  const file = new File(['{"a":1}'], 'backup.json');
  await expect(readPickedFile({ ...asset, file })).resolves.toBe('{"a":1}');
});

it('says which file it could not read when the picker gave no browser File', () => {
  expect(() => readPickedFile(asset)).toThrow('backup.json');
});

it('downloads a file through a link with a download name, then lets its address go', async () => {
  jest.useFakeTimers();
  const link = { href: '', download: '', click: jest.fn() };
  Object.assign(globalThis, { document: { createElement: jest.fn(() => link) } });
  const create = jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup');
  const revoke = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

  downloadFile!('backup.json', '{"a":1}');

  expect(link).toMatchObject({ href: 'blob:backup', download: 'backup.json' });
  expect(link.click).toHaveBeenCalled();
  await expect((create.mock.calls[0][0] as Blob).text()).resolves.toBe('{"a":1}');
  expect(revoke).not.toHaveBeenCalled();
  jest.runAllTimers();
  expect(revoke).toHaveBeenCalledWith('blob:backup');

  jest.useRealTimers();
  Reflect.deleteProperty(globalThis, 'document');
});
