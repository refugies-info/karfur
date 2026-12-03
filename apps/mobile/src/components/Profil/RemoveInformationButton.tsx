import { CustomButton } from "~/components/CustomButton";
import { styles } from "~/theme";

interface Props {
  onPress: () => void;
}

export const RemoveInformationButton = ({ onPress }: Props) => (
  <CustomButton
    textColor={styles.colors.dsfr_error}
    i18nKey="profile_screens.remove_information"
    defaultText="Supprimer cette information"
    onPress={onPress}
    withShadows={false}
    iconName="trash-2-outline"
    iconFirst
  />
);
