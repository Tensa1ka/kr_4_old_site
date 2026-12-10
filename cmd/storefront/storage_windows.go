package main

import (
	"errors"
	"fmt"
	"io"
	"os"
	"unsafe"

	"golang.org/x/sys/windows"
)

var errUnsafeStoreACL = errors.New("only the current user, SYSTEM and administrators may access storefront data")

func prepareDataDirectory(path string) error {
	if err := os.MkdirAll(path, 0700); err != nil {
		return err
	}
	err := checkPrivateDirectory(path)
	if !errors.Is(err, errUnsafeStoreACL) {
		return err
	}
	// Earlier releases could leave an empty directory after rejecting Windows modes.
	entries, readErr := os.ReadDir(path)
	if readErr != nil {
		return readErr
	}
	if len(entries) != 0 {
		return err
	}
	return restrictWindowsPath(path, "OICI")
}

func checkPrivateDirectory(path string) error {
	return checkWindowsStorePath(path, true)
}

func checkPrivateStateFile(path string) error {
	return checkWindowsStorePath(path, false)
}

func checkWindowsStorePath(path string, directory bool) error {
	ptr, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return err
	}
	attributes, err := windows.GetFileAttributes(ptr)
	if err != nil {
		return &os.PathError{Op: "inspect storefront data", Path: path, Err: err}
	}
	if attributes&windows.FILE_ATTRIBUTE_REPARSE_POINT != 0 ||
		(attributes&windows.FILE_ATTRIBUTE_DIRECTORY != 0) != directory {
		return fmt.Errorf("storefront data path must be a regular file or directory of the expected type: %s", path)
	}

	current, err := windows.GetCurrentProcessToken().GetTokenUser()
	if err != nil {
		return err
	}
	sd, err := windows.GetNamedSecurityInfo(path, windows.SE_FILE_OBJECT, windows.OWNER_SECURITY_INFORMATION|windows.DACL_SECURITY_INFORMATION)
	if err != nil {
		return err
	}
	owner, _, err := sd.Owner()
	if err != nil {
		return err
	}
	if !trustedStoreSID(owner, current.User.Sid) {
		return fmt.Errorf("storefront data path belongs to another user: %s", path)
	}
	dacl, _, err := sd.DACL()
	if err != nil && !errors.Is(err, windows.ERROR_OBJECT_NOT_FOUND) {
		return err
	}
	unsafeACL := fmt.Errorf("%w: %s", errUnsafeStoreACL, path)
	if dacl == nil {
		return unsafeACL
	}
	for index := uint32(0); index < uint32(dacl.AceCount); index++ {
		var ace *windows.ACCESS_ALLOWED_ACE
		if err := windows.GetAce(dacl, index, &ace); err != nil {
			return err
		}
		switch ace.Header.AceType {
		case windows.ACCESS_DENIED_ACE_TYPE:
			continue
		case windows.ACCESS_ALLOWED_ACE_TYPE:
			sid := (*windows.SID)(unsafe.Pointer(&ace.SidStart))
			if trustedStoreSID(sid, current.User.Sid) {
				continue
			}
		}
		return unsafeACL
	}
	return nil
}

func trustedStoreSID(sid, current *windows.SID) bool {
	return sid != nil && (sid.Equals(current) || sid.IsWellKnown(windows.WinLocalSystemSid) || sid.IsWellKnown(windows.WinBuiltinAdministratorsSid))
}

func restrictWindowsPath(path, inherit string) error {
	current, err := windows.GetCurrentProcessToken().GetTokenUser()
	if err != nil {
		return err
	}
	sddl := fmt.Sprintf("D:P(A;%s;FA;;;%s)(A;%s;FA;;;SY)(A;%s;FA;;;BA)", inherit, current.User.Sid.String(), inherit, inherit)
	sd, err := windows.SecurityDescriptorFromString(sddl)
	if err != nil {
		return err
	}
	dacl, _, err := sd.DACL()
	if err != nil {
		return err
	}
	return windows.SetNamedSecurityInfo(path, windows.SE_FILE_OBJECT,
		windows.DACL_SECURITY_INFORMATION|windows.PROTECTED_DACL_SECURITY_INFORMATION, nil, nil, dacl, nil)
}

func protectStateFile(path string) error { return restrictWindowsPath(path, "") }

func replaceStateFile(source, target string) error {
	from, err := windows.UTF16PtrFromString(source)
	if err != nil {
		return err
	}
	to, err := windows.UTF16PtrFromString(target)
	if err != nil {
		return err
	}
	return windows.MoveFileEx(from, to, windows.MOVEFILE_REPLACE_EXISTING|windows.MOVEFILE_WRITE_THROUGH)
}

func readStateFile(path string) ([]byte, error) {
	ptr, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return nil, err
	}
	handle, err := windows.CreateFile(ptr, windows.GENERIC_READ,
		windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE|windows.FILE_SHARE_DELETE,
		nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL, 0)
	if err != nil {
		return nil, &os.PathError{Op: "open storefront data", Path: path, Err: err}
	}
	file := os.NewFile(uintptr(handle), path)
	defer file.Close()
	return io.ReadAll(file)
}

// Windows persists the replacement through MoveFileEx rather than a directory fsync.
func syncStateDirectory(string) error { return nil }
