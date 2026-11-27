import { BurgerMenu } from "../components/lib/BurgerMenu/BurgerMenu";
import { selectCurrentGameInfo } from "../reducers/CurrentGameSlice";
import { selectPlayerUsername } from "../reducers/PlayerSlice";
import { useAppSelector } from "../store";
import HeaderTMA from "./HeaderTMA";
import HeaderWeb from "./HeaderWeb";
import MenuButton from "./MenuButton";
import { burgerMenuItems } from "../assets/BurgerMenuContent";
import type { BurgerMenuItemCallable } from "../components/lib/BurgerMenu/BurgerMenuItems";
import useTelegram from "../hooks/useTelegram";
import { useLogout } from "../hooks/useLogout";

type HeaderProps = {
  isMenuOpen: boolean;
  switchMenuOpen: () => void;
  closeMenu: () => void;
};

const Header: React.FC<HeaderProps> = ({ isMenuOpen, switchMenuOpen, closeMenu }) => {
  const username = useAppSelector(selectPlayerUsername);
  const currentGame = useAppSelector(selectCurrentGameInfo);
  const { logout } = useLogout();

  const { TMA } = useTelegram();

  return (<header className={`layout-header ${TMA ? '' : 'layout-header-web'}`}>
    {TMA ?
      <HeaderTMA
        menuButton={<MenuButton isMenuOpen={isMenuOpen} buttonClick={switchMenuOpen} />}
        title={currentGame?.title}
        username={username}
      /> :
      <HeaderWeb
        menuButton={<MenuButton isMenuOpen={isMenuOpen} buttonClick={switchMenuOpen} />}
        title={currentGame?.title}
        username={username}
      />
    }

    {isMenuOpen &&
      <div className="burger-menu-container">
        <BurgerMenu
          items={[...burgerMenuItems, { name: `\xa0\xa0\xa0\xa0\xa0\xa0Выйти`, callable: logout } as BurgerMenuItemCallable]}
          setClose={closeMenu} />
      </div>}
  </header>);
};

export default Header;
