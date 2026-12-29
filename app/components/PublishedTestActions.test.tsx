import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { showConfirmModal } from "@/components/ConfirmModal";
import { PublishedTestActions } from "./PublishedTestActions";

vi.mock("@/components/ConfirmModal", () => ({
  showConfirmModal: vi.fn(({ onConfirm }: { onConfirm: () => void }) =>
    onConfirm()
  ),
}));

const api = { rename: vi.fn(), remove: vi.fn() };
const onRenamed = vi.fn();
const onDeleted = vi.fn();
const onDeleteFailed = vi.fn();

function renderActions(canDelete: boolean) {
  render(
    <PublishedTestActions
      test={{
        id: "t1",
        title: "Optics",
        canDelete,
        deleteBlockedReason: canDelete
          ? undefined
          : "Can't be deleted, users have attempts",
      }}
      api={api}
      onRenamed={onRenamed}
      onDeleted={onDeleted}
      onDeleteFailed={onDeleteFailed}
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  api.rename.mockResolvedValue({});
  api.remove.mockResolvedValue({});
});

describe("PublishedTestActions", () => {
  it("disables delete and explains why on hover", async () => {
    renderActions(false);
    const button = screen.getByRole("button", { name: "Delete" });

    expect(button).toBeDisabled();
    fireEvent.mouseEnter(button.parentElement!);
    expect(
      await screen.findByText("Can't be deleted, users have attempts")
    ).toBeInTheDocument();
  });

  it("deletes after confirmation", async () => {
    renderActions(true);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(showConfirmModal).toHaveBeenCalled();
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(api.remove).toHaveBeenCalledWith("t1");
  });

  it("refreshes the row when the server refuses the delete", async () => {
    api.remove.mockRejectedValue(new Error("in use"));
    renderActions(true);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(onDeleteFailed).toHaveBeenCalled());
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it("renames with a trimmed title", async () => {
    renderActions(false);
    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    const input = await screen.findByRole("textbox", { name: "Test title" });
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();

    fireEvent.change(input, { target: { value: "  Optics II  " } });
    fireEvent.click(save);

    await waitFor(() => expect(onRenamed).toHaveBeenCalled());
    expect(api.rename).toHaveBeenCalledWith("t1", "Optics II");
  });
});
