//go:build !windows

package main

import (
	"fmt"
	"os"
)

func prepareDataDirectory(path string) error {
	if err := os.MkdirAll(path, 0700); err != nil {
		return err
	}
	return checkPrivateDirectory(path)
}

func checkPrivateDirectory(path string) error {
	info, err := os.Lstat(path)
	if err != nil {
		return err
	}
	if !info.IsDir() || info.Mode().Perm()&0077 != 0 {
		return fmt.Errorf("storefront data directory must be a private directory (mode 0700): %s", path)
	}
	return nil
}

func checkPrivateStateFile(path string) error {
	info, err := os.Lstat(path)
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() || info.Mode().Perm()&0077 != 0 {
		return fmt.Errorf("storefront data file must be a private regular file (mode 0600): %s", path)
	}
	return nil
}

func protectStateFile(string) error { return nil }

func replaceStateFile(source, target string) error { return os.Rename(source, target) }

func readStateFile(path string) ([]byte, error) { return os.ReadFile(path) }

func syncStateDirectory(path string) error {
	dir, err := os.Open(path)
	if err != nil {
		return err
	}
	defer dir.Close()
	return dir.Sync()
}
