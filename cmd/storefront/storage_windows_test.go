package main

import (
	"errors"
	"path/filepath"
	"testing"

	"golang.org/x/sys/windows"
)

func TestWindowsRepairsEmptyDirectoryWithSharedACL(t *testing.T) {
	dir := t.TempDir()
	sd, err := windows.SecurityDescriptorFromString("D:P(A;OICI;FA;;;WD)")
	if err != nil {
		t.Fatal(err)
	}
	dacl, _, err := sd.DACL()
	if err != nil {
		t.Fatal(err)
	}
	if err := windows.SetNamedSecurityInfo(dir, windows.SE_FILE_OBJECT,
		windows.DACL_SECURITY_INFORMATION|windows.PROTECTED_DACL_SECURITY_INFORMATION, nil, nil, dacl, nil); err != nil {
		t.Fatal(err)
	}
	if err := checkPrivateDirectory(dir); !errors.Is(err, errUnsafeStoreACL) {
		t.Fatalf("shared directory should be rejected: %v", err)
	}

	store, err := openStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer store.lock.Close()
	if err := checkPrivateDirectory(dir); err != nil {
		t.Fatal(err)
	}
	if err := checkPrivateStateFile(filepath.Join(dir, "store.json")); err != nil {
		t.Fatal(err)
	}
	if _, err := loadState(dir); err != nil {
		t.Fatal(err)
	}
}
