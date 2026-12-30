import { MobileFrenchLevel } from "@refugies-info/api-types";
import { fireEvent } from "@testing-library/react-native";
import { initialRootStateFactory } from "~/services/redux/reducers";
import {
  removeUserAgeActionCreator,
  removeUserFrenchLevelActionCreator,
} from "~/services/redux/User/user.actions";
import { initialUserState } from "~/services/redux/User/user.reducer";
import { wrapWithProvidersAndRender } from "../../../jest/wrapWithProvidersAndRender";
import { AgeProfilScreen } from "../AgeProfilScreen";
import { FrenchLevelProfilScreen } from "../FrenchLevelProfilScreen";

const mockDispatch = jest.fn();
jest.mock("react-redux", () => ({
  ...jest.requireActual("react-redux"),
  useDispatch: () => mockDispatch,
}));

jest.mock("../../../hooks/useTranslationWithRTL", () => ({
  useTranslationWithRTL: jest.fn().mockReturnValue({
    i18n: { changeLanguage: jest.fn() },
    t: jest.fn().mockImplementation((key) => key),
    isRTL: false,
  }),
}));

const screens = [
  ["age", AgeProfilScreen, { age: "18 à 25 ans" }, removeUserAgeActionCreator(true)],
  [
    "French level",
    FrenchLevelProfilScreen,
    { frenchLevel: MobileFrenchLevel["Je parle bien"] },
    removeUserFrenchLevelActionCreator(true),
  ],
] as const;

describe.each(screens)("removing the %s from the profile", (_, Component, userFields, action) => {
  beforeEach(() => jest.clearAllMocks());

  const render = (user: object) => {
    const navigation = { goBack: jest.fn(), navigate: jest.fn(), setOptions: jest.fn() };
    const screen = wrapWithProvidersAndRender({
      Component: Component as any,
      compProps: { navigation },
      reduxState: { ...initialRootStateFactory(), user: { ...initialUserState, ...user } },
    });
    return { screen, navigation };
  };

  it("removes it and goes back", () => {
    const { screen, navigation } = render(userFields);
    fireEvent.press(screen.getByText("profile_screens.remove_information"));
    expect(mockDispatch).toHaveBeenCalledWith(action);
    expect(navigation.goBack).toHaveBeenCalled();
  });

  it("offers nothing to remove when it is empty", () => {
    const { screen } = render({});
    expect(screen.queryByText("profile_screens.remove_information")).toBeNull();
  });
});
