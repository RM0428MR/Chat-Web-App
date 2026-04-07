import { useState } from "react";
import "./Sidebar.scss";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import AddIcon from "@mui/icons-material/Add";
import SidebarChannel from "./SidebarChannel";
import MicIcon from "@mui/icons-material/Mic";
import HeadphonesIcon from "@mui/icons-material/Headphones";
import SettingsIcon from "@mui/icons-material/Settings";
import { auth, db } from "../../firebase";
import { useAppSelector } from "../../app/hooks";
import useCollection from "../../hooks/useCollection";
import { addDoc, collection } from "firebase/firestore";

const Sidebar = () => {
  const user = useAppSelector((state) => state.user.user);
  const { documents: channels, loading, error } = useCollection("channels");
  const [addError, setAddError] = useState<string | null>(null);

  const addChannel = async () => {
    setAddError(null);
    const channelName = prompt("新しいチャンネルを作成")?.trim();

    if (channelName) {
      try {
        await addDoc(collection(db, "channels"), { channelName });
      } catch (err) {
        console.error("チャンネル作成に失敗:", err);
        setAddError("チャンネルの作成に失敗しました。");
      }
    }
  };

  return (
    <div className="sidebar">
      <div className="sidebarLeft">
        <div className="serverIcon">
          <img src="/chat.jpg" alt="Chat app logo" />
        </div>
        <div className="serverIcon">
          <img src="/logo192.png" alt="React logo" />
        </div>
      </div>

      <div className="sidebarRight">
        <div className="sidebarTop">
          <h3>Hello</h3>
          <ExpandMoreIcon />
        </div>

        <div className="sidebarChannels">
          <div className="sidebarChannelsHeader">
            <div className="sidebarHeader">
              <ExpandMoreIcon />
              <h4>チャンネル</h4>
            </div>
            <AddIcon className="sidebarAddIcon" onClick={addChannel} />
          </div>

          <div className="sidebarChannelList">
            {loading && <p className="sidebarStatus">読み込み中…</p>}
            {error && <p className="sidebarError">{error}</p>}
            {!loading && !error && channels.length === 0 && (
              <p className="sidebarStatus">チャンネルがありません</p>
            )}
            {addError && <p className="sidebarError">{addError}</p>}
            {channels.map((channel) => (
              <SidebarChannel channel={channel} key={channel.id} />
            ))}
          </div>

          <div className="sidebarFooter">
            <div className="sidebarAccount">
              <img
                src={user?.photo ?? undefined}
                alt={user?.displayName ?? "User avatar"}
                onClick={() => auth.signOut()}
              />
              <div className="accountName">
                <h4>{user?.displayName}</h4>
                <span>{user ? `#${user.uid.substring(0, 4)}` : ""}</span>
              </div>
            </div>
            <div className="sidebarVoice">
              <MicIcon />
              <HeadphonesIcon />
              <SettingsIcon />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
