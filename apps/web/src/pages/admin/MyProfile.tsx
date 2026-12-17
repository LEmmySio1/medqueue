import ProfileForm from '../../shared/components/ProfileForm';

/** Edits only the signed-in operational account. @example <MyProfile /> */
export default function MyProfile() {
    return <ProfileForm endpoint="/admin/profile/mine" operational />;
}
