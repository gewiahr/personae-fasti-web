import { useEffect } from "react";
import { RecordFeed } from "./RecordFeed";
import { RecordInput } from "./RecordInput";
import { selectCurrentGame, loadCurrentGameRecords } from "@/reducers/CurrentGameSlice";
import { selectAuthorization } from "@/reducers/PlayerSlice";
import { useAppDispatch, useAppSelector } from "@/store";


export const RecordPage = () => {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuthorization);
  const { game, records, selectedGameExt } = useAppSelector(selectCurrentGame);

  useEffect(() => {
    if (selectedGameExt) dispatch(loadCurrentGameRecords({ auth, gameExt: selectedGameExt }));
  }, [auth, dispatch, selectedGameExt]);

  return (
    <div className="layout-page">
      {game && <>
        <RecordInput />
        <RecordFeed 
          records={records} 
          editable
          showQuests
          showSessions 
        />
      </>}
    </div>
  );
};
