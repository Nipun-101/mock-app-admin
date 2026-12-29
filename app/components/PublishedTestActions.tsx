"use client";

import { useState } from "react";
import { Button, Input, Modal, Tooltip, message } from "antd";
import { DeleteOutlined, EditOutlined } from "@ant-design/icons";
import { showConfirmModal } from "@/components/ConfirmModal";
import { formatEzPrepError } from "@/app/services/ezprep-api";

export interface PublishedTestRow {
  id: string;
  title?: string;
  /** Computed by the server; delete stays disabled unless it says true. */
  canDelete?: boolean;
  deleteBlockedReason?: string;
}

interface PublishedTestActionsProps {
  test: PublishedTestRow;
  api: {
    rename: (id: string, title: string) => Promise<unknown>;
    remove: (id: string) => Promise<unknown>;
  };
  onRenamed: () => void;
  onDeleted: () => void;
  /** The delete was refused, so the row's flags may be stale. */
  onDeleteFailed: () => void;
}

export function PublishedTestActions({
  test,
  api,
  onRenamed,
  onDeleted,
  onDeleteFailed,
}: PublishedTestActionsProps) {
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const nextTitle = title.trim();
  const canSave = nextTitle !== "" && nextTitle !== (test.title || "");

  const openRename = () => {
    setTitle(test.title || "");
    setRenaming(true);
  };

  const handleRename = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await api.rename(test.id, nextTitle);
      message.success("Test renamed");
      setRenaming(false);
      onRenamed();
    } catch (error) {
      message.error(formatEzPrepError(error, "Failed to rename test"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    showConfirmModal({
      title: "Delete Test",
      content: `Delete "${test.title || "this test"}"? This cannot be undone.`,
      onConfirm: async () => {
        setDeleting(true);
        try {
          await api.remove(test.id);
          message.success("Test deleted");
          onDeleted();
        } catch (error) {
          message.error(formatEzPrepError(error, "Failed to delete test"));
          onDeleteFailed();
        } finally {
          setDeleting(false);
        }
      },
    });
  };

  return (
    <>
      <Tooltip title="Rename">
        <Button
          type="text"
          size="small"
          aria-label="Rename"
          icon={<EditOutlined />}
          onClick={openRename}
        />
      </Tooltip>
      <Tooltip
        title={
          test.canDelete
            ? "Delete"
            : test.deleteBlockedReason || "Can't be deleted"
        }
      >
        {/* A disabled button emits no hover events of its own. */}
        <span className="inline-block">
          <Button
            type="text"
            size="small"
            danger
            aria-label="Delete"
            icon={<DeleteOutlined />}
            disabled={!test.canDelete}
            loading={deleting}
            onClick={handleDelete}
          />
        </span>
      </Tooltip>
      <Modal
        title="Rename Test"
        open={renaming}
        okText="Save"
        confirmLoading={saving}
        okButtonProps={{
          disabled: !canSave,
          // The base button reset would otherwise leave it white until hover.
          className: canSave ? "bg-blue-600 hover:!bg-blue-700" : undefined,
        }}
        onOk={handleRename}
        onCancel={() => setRenaming(false)}
        destroyOnHidden
      >
        <Input
          aria-label="Test title"
          autoFocus
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onPressEnter={handleRename}
        />
        <p className="mt-2 text-gray-500">
          Attempts already started keep the old title.
        </p>
      </Modal>
    </>
  );
}
