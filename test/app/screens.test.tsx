import { render, screen } from '@testing-library/react-native';

import LessonsScreen from '@/app/index';
import SettingsScreen from '@/app/settings';
import ActivityScreen from '@/app/activity';
import { Strings } from '@/constants/strings';

describe('tab screens', () => {
  it.each([
    ['Lessons', LessonsScreen, Strings.lessons],
    ['Activity', ActivityScreen, Strings.activity],
    ['Settings', SettingsScreen, Strings.settings],
  ])('%s shows its title as a header and its empty state', async (_name, Component, text) => {
    await render(<Component />);

    expect(screen.getByRole('header', { name: text.title })).toBeTruthy();
    expect(screen.getByText(text.empty)).toBeTruthy();
  });
});
